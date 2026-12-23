import { and, eq, isNull } from 'drizzle-orm';
import { useSyncExternalStore } from 'react';

import { limitTime, type ExtrasDeps } from '@/add/releaseExtras';
import { coverUrls } from '@/covers/covers';
import { albumArtists, albums, artists } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { appLog, errorText } from '@/log/log';
import { NetworkError } from '@/musicbrainz/client';
import { topGenres } from '@/musicbrainz/genres';
import { OfflineError } from '@/offline/offlineMode';
import { defaultKvStore, type KeyValueStore } from '@/settings/kvStore';
import type { NewAlbum } from '@/shelf/types';

const STEPS = ['cover', 'disc', 'artists', 'genres', 'links'] as const;
type Step = (typeof STEPS)[number];
/** Obrazy z Cover Art Archive i dane z MusicBrainz idą równolegle, więc wolny serwer obrazów nie wstrzymuje danych. */
const LANES: readonly (readonly Step[])[] = [
  ['cover', 'disc'],
  ['artists', 'genres', 'links'],
];

interface Job {
  albumId: string;
  /** Kroki, które jeszcze zostały. */
  steps: Step[];
  /** Gatunki zapisane przy dodaniu (kolumna `genres`); inne w bazie = zmienione ręcznie, więc ich nie ruszamy. */
  genres: string | null;
  /** Nieudane próby kroków (bez braku połączenia, który się nie liczy). */
  failures: Partial<Record<Step, number>>;
}

export interface ExtrasQueueDeps extends Omit<ExtrasDeps, 'knownArtist' | 'timeoutMs'> {
  deleteFile: (path: string) => void;
  isOffline: () => boolean;
}

export interface ExtrasQueue {
  /** Dopisuje płytę świeżo dodaną na półkę (działa też przed `start`). */
  add(albumId: string, album: NewAlbum): void;
  /** Podłącza bazę i sieć, po czym dokańcza kolejkę z poprzedniego uruchomienia. */
  start(db: ShelfDb, deps: ExtrasQueueDeps): void;
  /** Próbuje od razu, bez czekania na koniec przerwy (powrót do aplikacji, wyłączony tryb offline). */
  wake(): void;
  /** Koniec bieżącego przebiegu (testy). */
  idle(): Promise<void>;
  /** Liczba płyt czekających na uzupełnienie. */
  getSnapshot(): number;
  subscribe(listener: () => void): () => void;
}

const STORAGE_KEY = 'shelfi.extrasQueue';
/** Po tylu błędach krok jest porzucany; dane można dociągnąć w „Uzupełnij dane płyt”. */
const MAX_BUSY_FAILURES = 10;
const MAX_OTHER_FAILURES = 3;
/** Przerwa po braku sieci (wspólna dla toru) i po błędzie serwera; każda kolejna jest dwa razy dłuższa. */
const NETWORK_PAUSE_MS = 3_000;
const BUSY_PAUSE_MS = 10_000;
const MAX_PAUSE_MS = 30_000;
/** W tle nikt nie czeka na obraz, a archive.org bywa bardzo wolne. */
const DOWNLOAD_TIMEOUT_MS = 60_000;

function isJob(v: unknown): v is Job {
  const j = v as Partial<Job> | null;
  return (
    typeof j?.albumId === 'string' &&
    Array.isArray(j.steps) &&
    j.steps.every((s) => STEPS.includes(s)) &&
    (j.genres === null || typeof j.genres === 'string')
  );
}

function loadJobs(kv: KeyValueStore | null): Job[] {
  try {
    const parsed: unknown = JSON.parse(kv?.getItemSync(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isJob)
      .map((j) => ({ ...j, failures: typeof j.failures === 'object' ? (j.failures ?? {}) : {} }));
  } catch {
    return [];
  }
}

interface Lane {
  steps: readonly Step[];
  busy: boolean;
  current: Promise<void>;
  timer: ReturnType<typeof setTimeout> | null;
  /** Brak sieci albo przeciążony MusicBrainz: do tej chwili tor nie wysyła niczego. */
  pausedUntil: number;
  /** Przerwy pod rząd – każda podwaja następną. */
  retries: number;
}

const doubled = (base: number, times: number) => Math.min(base * 2 ** times, MAX_PAUSE_MS);

/**
 * Trwała kolejka uzupełniania płyt dodanych z listy skanów: okładka (gdy nie udała się przy dodawaniu), zdjęcie
 * płyty, gatunki, linki, opis i zdjęcie artysty. Stan zapisuje się po każdym kroku, więc zamknięcie aplikacji
 * niczego nie gubi. Nieudany krok wraca po przerwie (od 3 s bez sieci, od 10 s po błędzie serwera, najwyżej 30 s)
 * i ustępuje krokom, których jeszcze nie próbowano.
 */
export function createExtrasQueue(kv: KeyValueStore | null = null): ExtrasQueue {
  let jobs = loadJobs(kv);
  let context: { db: ShelfDb; deps: ExtrasQueueDeps } | null = null;
  /** Kiedy najwcześniej ponowić nieudany krok (`albumId/krok`); brak wpisu = jeszcze nie próbowano. */
  const retryAt = new Map<string, number>();
  const lanes: Lane[] = LANES.map((steps) => ({
    steps,
    busy: false,
    current: Promise.resolve(),
    timer: null,
    pausedUntil: 0,
    retries: 0,
  }));
  const listeners = new Set<() => void>();
  const keyOf = (albumId: string, step: Step) => `${albumId}/${step}`;

  const commit = (next: Job[]) => {
    const changed = next.length !== jobs.length;
    jobs = next;
    try {
      kv?.setItemSync(STORAGE_KEY, JSON.stringify(jobs));
    } catch {
      // zapis się nie udał – kolejka działa do końca sesji
    }
    if (changed) listeners.forEach((l) => l());
  };

  /** Krok zrobiony albo porzucony; płyta bez kroków znika z kolejki. */
  const finish = (albumId: string, step: Step) => {
    retryAt.delete(keyOf(albumId, step));
    commit(
      jobs
        .map((j) => (j.albumId === albumId ? { ...j, steps: j.steps.filter((s) => s !== step) } : j))
        .filter((j) => j.steps.length > 0),
    );
  };

  /** Następny krok toru: najpierw jeszcze niepróbowane (w kolejności dodania), potem najdawniej nieudany. */
  const pick = (lane: Lane): { job: Job; step: Step; at: number } | null => {
    let best: { job: Job; step: Step; at: number } | null = null;
    for (const job of jobs) {
      for (const step of lane.steps) {
        if (!job.steps.includes(step)) continue;
        const at = retryAt.get(keyOf(job.albumId, step)) ?? 0;
        if (!best || at < best.at) best = { job, step, at };
      }
    }
    return best;
  };

  const onError = (lane: Lane, job: Job, step: Step, e: unknown) => {
    appLog.warn('uzupełnianie', `${step}: ${errorText(e)}`);
    const now = Date.now();
    const busy = e instanceof NetworkError && e.busy;
    if (e instanceof NetworkError && !busy) {
      lane.pausedUntil = now + doubled(NETWORK_PAUSE_MS, lane.retries++);
      retryAt.set(keyOf(job.albumId, step), now);
      return;
    }
    const failures = (job.failures[step] ?? 0) + 1;
    if (failures >= (busy ? MAX_BUSY_FAILURES : MAX_OTHER_FAILURES)) {
      finish(job.albumId, step);
      return;
    }
    commit(jobs.map((j) => (j.albumId === job.albumId ? { ...j, failures: { ...j.failures, [step]: failures } } : j)));
    retryAt.set(keyOf(job.albumId, step), now + doubled(BUSY_PAUSE_MS, failures - 1));
    // MusicBrainz liczy wszystkie zapytania z telefonu, więc po 503 czeka cały tor danych.
    if (busy && !lane.steps.includes('cover')) lane.pausedUntil = now + doubled(BUSY_PAUSE_MS, lane.retries++);
  };

  async function run(lane: Lane, db: ShelfDb, deps: ExtrasQueueDeps): Promise<void> {
    try {
      for (let next = pick(lane); next; next = pick(lane)) {
        if (deps.isOffline()) return; // ruszy po wyłączeniu trybu offline (`wake`)
        const { job, step, at } = next;
        if (!db.select({ id: albums.id }).from(albums).where(eq(albums.id, job.albumId)).get()) {
          commit(jobs.filter((j) => j.albumId !== job.albumId)); // płyta usunięta z półki
          continue;
        }
        const wait = Math.max(at, lane.pausedUntil) - Date.now();
        if (wait > 0) {
          lane.timer = setTimeout(() => kick(lane), wait);
          return;
        }
        try {
          await runStep(db, deps, job, step);
          lane.retries = 0;
          finish(job.albumId, step);
        } catch (e) {
          if (e instanceof OfflineError) return;
          onError(lane, job, step, e);
        }
      }
    } finally {
      // Gaśnie dokładnie z końcem pętli, więc płyta dodana zaraz potem uruchomi nowy przebieg.
      lane.busy = false;
    }
  }

  function kick(lane: Lane): void {
    if (lane.busy || !context) return;
    if (lane.timer) clearTimeout(lane.timer);
    lane.timer = null;
    const { db, deps } = context;
    lane.busy = true;
    lane.current = run(lane, db, deps).catch(() => {
      // błąd bazy – kolejka zostaje zapisana, spróbuje przy następnym `wake`
    });
  }

  function wake(): void {
    // Bez czekania, ale nieudane kroki nadal po niepróbowanych.
    for (const key of retryAt.keys()) retryAt.set(key, 1);
    for (const lane of lanes) {
      lane.pausedUntil = 0;
      lane.retries = 0;
      kick(lane);
    }
  }

  return {
    add(albumId, album) {
      const steps = STEPS.filter((s) => s !== 'cover' || !album.coverPath);
      const genres = album.genres == null ? null : JSON.stringify(album.genres);
      commit([...jobs.filter((j) => j.albumId !== albumId), { albumId, steps, genres, failures: {} }]);
      lanes.forEach(kick);
    },
    start(db, deps) {
      context = { db, deps };
      wake();
    },
    wake,
    idle: async () => void (await Promise.all(lanes.map((l) => l.current))),
    getSnapshot: () => jobs.length,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** Pobranie pliku z limitem czasu; `null` = obrazu nie ma, błąd = do ponowienia. */
const download = (deps: ExtrasQueueDeps, start: () => Promise<string | null>) =>
  limitTime(start, DOWNLOAD_TIMEOUT_MS, deps.deleteFile);

const changes = (result: unknown) => (result as { changes?: number }).changes ?? 0;

/**
 * Jeden krok dla jednej płyty. Dane czytane są z bazy tuż przed zapisem, a zapis uzupełnia tylko puste pola, więc
 * edycja w trakcie pobierania nie ginie. Nowe dane zmieniają `updated_at`: kopia zapasowa zrobiona zaraz po dodaniu płyt
 * jeszcze ich nie ma, więc ta zmiana musi uruchomić następną.
 */
async function runStep(db: ShelfDb, deps: ExtrasQueueDeps, job: Job, step: Step): Promise<void> {
  const read = () => db.select().from(albums).where(eq(albums.id, job.albumId)).get();
  const album = read();
  if (!album) return;
  const byId = eq(albums.id, job.albumId);
  const { mbid, releaseGroupMbid } = album;

  switch (step) {
    case 'cover': {
      if (!mbid || album.coverPath) return;
      const path = await download(deps, () => deps.downloadCover(coverUrls(mbid, releaseGroupMbid)));
      if (!path) return;
      const result = db
        .update(albums)
        .set({ coverPath: path, updatedAt: Date.now() })
        .where(and(byId, isNull(albums.coverPath)))
        .run();
      if (changes(result) === 0) deps.deleteFile(path);
      return;
    }
    case 'disc': {
      if (!mbid || album.discImagePath) return;
      const url = await deps.findDiscImage(mbid);
      if (!url) return;
      const path = await download(deps, () => deps.downloadDiscImage(url));
      if (!path) throw new Error('Nie udało się pobrać zdjęcia płyty');
      const result = db
        .update(albums)
        .set({ discImagePath: path, updatedAt: Date.now() })
        .where(and(byId, isNull(albums.discImagePath)))
        .run();
      if (changes(result) === 0) deps.deleteFile(path);
      return;
    }
    case 'genres': {
      if (!releaseGroupMbid || album.genres !== job.genres) return;
      const top = topGenres(await deps.fetchReleaseGroupGenres(releaseGroupMbid));
      if (read()?.genres !== job.genres) return;
      const genres = top.length > 0 ? JSON.stringify(top) : (job.genres ?? '[]');
      if (genres === job.genres) return;
      db.update(albums)
        .set({ genres, updatedAt: top.length > 0 ? Date.now() : album.updatedAt })
        .where(byId)
        .run();
      return;
    }
    case 'links': {
      if (!releaseGroupMbid || (album.spotifyUrl && album.youtubeUrl)) return;
      const links = await deps.fetchReleaseGroupLinks(releaseGroupMbid);
      const current = read();
      const spotifyUrl = current?.spotifyUrl ?? links.spotifyUrl;
      const youtubeUrl = current?.youtubeUrl ?? links.youtubeUrl;
      if (spotifyUrl === current?.spotifyUrl && youtubeUrl === current?.youtubeUrl) return;
      db.update(albums).set({ spotifyUrl, youtubeUrl, updatedAt: Date.now() }).where(byId).run();
      return;
    }
    case 'artists': {
      const credits = db
        .select({ id: artists.id, mbid: artists.mbid, bio: artists.bio, imagePath: artists.imagePath })
        .from(albumArtists)
        .innerJoin(artists, eq(albumArtists.artistId, artists.id))
        .where(eq(albumArtists.albumId, job.albumId))
        .all();
      // Ten sam artysta może wystąpić w opisie kilka razy („X feat. X”).
      const missing = new Map(credits.filter((a) => a.mbid && (!a.bio || !a.imagePath)).map((a) => [a.id, a]));
      const touch = () => db.update(albums).set({ updatedAt: Date.now() }).where(byId).run();
      for (const artist of missing.values()) {
        const bio = await deps.fetchBio(artist.mbid!);
        if (!bio) continue;
        const { imageUrl, ...text } = bio;
        // Opis zapisujemy przed zdjęciem: nieudane pobranie zdjęcia ponawia krok, ale opis już jest.
        const saved = db
          .update(artists)
          .set(text)
          .where(and(eq(artists.id, artist.id), isNull(artists.bio)))
          .run();
        if (changes(saved) > 0) touch();
        const path =
          imageUrl && !artist.imagePath ? await download(deps, () => deps.downloadArtistImage(imageUrl)) : null;
        if (!path) continue;
        const result = db
          .update(artists)
          .set({ imagePath: path })
          .where(and(eq(artists.id, artist.id), isNull(artists.imagePath)))
          .run();
        if (changes(result) > 0) touch();
        else deps.deleteFile(path);
      }
      return;
    }
  }
}

/** Jedna kolejka na całą aplikację. */
export const extrasQueue = createExtrasQueue(defaultKvStore());

/** Ile płyt czeka na uzupełnienie w tle. */
export function useExtrasPending(queue: ExtrasQueue = extrasQueue): number {
  return useSyncExternalStore(queue.subscribe, queue.getSnapshot, queue.getSnapshot);
}
