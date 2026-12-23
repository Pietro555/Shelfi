import { and, eq, isNull } from 'drizzle-orm';
import { useSyncExternalStore } from 'react';

import { DOWNLOAD_TIMEOUT_MS, withTimeout, type ExtrasDeps } from '@/add/releaseExtras';
import { coverUrls } from '@/covers/covers';
import { albumArtists, albums, artists } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { NetworkError } from '@/musicbrainz/client';
import { topGenres } from '@/musicbrainz/genres';
import { OfflineError } from '@/offline/offlineMode';
import { defaultKvStore, type KeyValueStore } from '@/settings/kvStore';
import type { NewAlbum } from '@/shelf/types';

const STEPS = ['cover', 'disc', 'genres', 'links', 'artists'] as const;
type Step = (typeof STEPS)[number];

interface Job {
  albumId: string;
  /** Kroki, które jeszcze zostały. */
  steps: Step[];
  /** Gatunki zapisane przy dodaniu (kolumna `genres`); inne w bazie = zmienione ręcznie, więc ich nie ruszamy. */
  genres: string | null;
  /** Błędy inne niż brak połączenia (np. HTTP 404) od ostatniego porzuconego kroku. */
  failures: number;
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
/** Krok z trwałym błędem jest porzucany; dane można dociągnąć w „Uzupełnij dane płyt”. */
const MAX_FAILURES = 3;
/** Pierwsza przerwa: krótka przy braku sieci, dłuższa przy przeciążonym serwerze (503), żeby nie przedłużać blokady. */
const NETWORK_PAUSE_MS = 3_000;
const BUSY_PAUSE_MS = 10_000;
const MAX_PAUSE_MS = 30_000;

function isJob(v: unknown): v is Job {
  const j = v as Partial<Job> | null;
  return (
    typeof j?.albumId === 'string' &&
    Array.isArray(j.steps) &&
    j.steps.every((s) => STEPS.includes(s)) &&
    (j.genres === null || typeof j.genres === 'string') &&
    typeof j.failures === 'number'
  );
}

function loadJobs(kv: KeyValueStore | null): Job[] {
  try {
    const parsed: unknown = JSON.parse(kv?.getItemSync(STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isJob) : [];
  } catch {
    return [];
  }
}

/**
 * Trwała kolejka uzupełniania płyt dodanych z listy skanów: zdjęcie płyty, gatunki, linki, opis i zdjęcie artysty
 * (oraz okładka, gdy nie udała się przy dodawaniu). Płyty idą po jednej, a stan zapisuje się po każdym kroku, więc
 * zamknięcie aplikacji niczego nie gubi. Brak połączenia zatrzymuje kolejkę na rosnącą przerwę (od 3 s, po 503 od 10 s, najwyżej 30 s).
 */
export function createExtrasQueue(kv: KeyValueStore | null = null): ExtrasQueue {
  let jobs = loadJobs(kv);
  let context: { db: ShelfDb; deps: ExtrasQueueDeps } | null = null;
  let busy = false;
  let current: Promise<void> = Promise.resolve();
  let timer: ReturnType<typeof setTimeout> | null = null;
  /** Nieudane przebiegi pod rząd – każdy podwaja przerwę. */
  let retries = 0;
  const listeners = new Set<() => void>();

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

  /** Zastępuje zadanie (bez kroków – usuwa); `last`: przenosi je na koniec, żeby nie blokowało innych płyt. */
  const replace = (job: Job, last = false) => {
    if (job.steps.length === 0) commit(jobs.filter((j) => j.albumId !== job.albumId));
    else if (last) commit([...jobs.filter((j) => j.albumId !== job.albumId), job]);
    else commit(jobs.map((j) => (j.albumId === job.albumId ? job : j)));
  };

  async function run(db: ShelfDb, deps: ExtrasQueueDeps): Promise<void> {
    while (jobs.length > 0) {
      if (deps.isOffline()) return; // ruszy po wyłączeniu trybu offline (`wake`)
      const job = jobs[0];
      const [step, ...rest] = job.steps;
      if (!step || !db.select({ id: albums.id }).from(albums).where(eq(albums.id, job.albumId)).get()) {
        replace({ ...job, steps: [] }); // płyta usunięta z półki
        continue;
      }
      try {
        await runStep(db, deps, job, step);
        replace({ ...job, steps: rest });
        if (rest.length === 0) retries = 0;
      } catch (e) {
        if (e instanceof OfflineError) return;
        if (e instanceof NetworkError) {
          replace({ ...job, steps: [...rest, step] }, true);
          const pause = Math.min((e.busy ? BUSY_PAUSE_MS : NETWORK_PAUSE_MS) * 2 ** retries, MAX_PAUSE_MS);
          retries += 1;
          timer = setTimeout(() => {
            timer = null;
            kick();
          }, pause);
          return;
        }
        const failures = job.failures + 1;
        replace(
          failures >= MAX_FAILURES
            ? { ...job, steps: rest, failures: 0 }
            : { ...job, steps: [...rest, step], failures },
        );
      }
    }
  }

  function kick(): void {
    if (busy || timer || !context || jobs.length === 0) return;
    const { db, deps } = context;
    busy = true;
    // `busy` gaśnie w tej samej chwili, w której pętla kończy – płyta dodana zaraz potem uruchomi nowy przebieg.
    current = (async () => {
      try {
        await run(db, deps);
      } catch {
        // błąd bazy – kolejka zostaje zapisana, spróbuje przy następnym `wake`
      } finally {
        busy = false;
      }
    })();
  }

  function wake(): void {
    if (timer) clearTimeout(timer);
    timer = null;
    retries = 0;
    kick();
  }

  return {
    add(albumId, album) {
      const steps = STEPS.filter((s) => s !== 'cover' || !album.coverPath);
      const genres = album.genres == null ? null : JSON.stringify(album.genres);
      commit([...jobs.filter((j) => j.albumId !== albumId), { albumId, steps, genres, failures: 0 }]);
      kick();
    },
    start(db, deps) {
      context = { db, deps };
      wake();
    },
    wake,
    idle: () => current,
    getSnapshot: () => jobs.length,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** Pobranie pliku z limitem czasu; `null` = nie udało się. W trybie offline `OfflineError`, żeby krok poczekał. */
async function download(deps: ExtrasQueueDeps, start: () => Promise<string | null>): Promise<string | null> {
  const path = await withTimeout(start, DOWNLOAD_TIMEOUT_MS, deps.deleteFile);
  if (!path && deps.isOffline()) throw new OfflineError();
  return path;
}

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
      const missing = new Map(credits.filter((a) => a.mbid && !a.bio).map((a) => [a.id, a]));
      for (const artist of missing.values()) {
        const bio = await deps.fetchBio(artist.mbid!);
        if (!bio) continue;
        const { imageUrl, ...text } = bio;
        const path =
          imageUrl && !artist.imagePath ? await download(deps, () => deps.downloadArtistImage(imageUrl)) : null;
        db.update(artists)
          .set(text)
          .where(and(eq(artists.id, artist.id), isNull(artists.bio)))
          .run();
        db.update(albums).set({ updatedAt: Date.now() }).where(byId).run();
        if (!path) continue;
        const result = db
          .update(artists)
          .set({ imagePath: path })
          .where(and(eq(artists.id, artist.id), isNull(artists.imagePath)))
          .run();
        if (changes(result) === 0) deps.deleteFile(path);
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
