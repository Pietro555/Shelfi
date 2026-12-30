import { useSyncExternalStore } from 'react';

import type { ArtistBio } from '@/artistBio/artistBio';
import { fillMissingArtistImages, type FillProgress } from '@/artistBio/fillMissingImages';
import { fillMissingCovers } from '@/covers/fillMissingCovers';
import type { ShelfDb } from '@/db/types';
import { fillMissingDetails, type DetailsDeps } from '@/details/fillMissingDetails';
import { fillReleaseInfo } from '@/details/fillReleaseInfo';
import { fillTrackArtists } from '@/details/fillTrackArtists';
import { fillVinylSides } from '@/details/fillVinylSides';
import { fillMissingDiscImages } from '@/disc/fillMissingDiscImages';
import type { NewAlbum } from '@/shelf/types';

export interface FillAllDeps extends Omit<DetailsDeps, 'getReleaseDetails'> {
  downloadCover: (urls: string[]) => Promise<string | null>;
  discardCover: (path: string) => void;
  findDiscImage: (mbid: string) => Promise<string | null>;
  downloadDiscImage: (url: string) => Promise<string | null>;
  /** Pełne wydanie – wspólne dla numeru, kraju, wykonawców utworów, stron winyli i gatunków. */
  getRelease: (mbid: string) => Promise<NewAlbum>;
  fetchBio: (artistMbid: string) => Promise<ArtistBio | null>;
  downloadArtistImage: (url: string) => Promise<string | null>;
}

export interface FillAllProgress {
  label: string;
  done: number;
  total: number;
}

export interface FillAllResult {
  /** Ile płyt/artystów dostało dane, po kolei według kroków. */
  filled: { name: string; count: number }[];
  failed: number;
  lastError: string | null;
  stopped: boolean;
}

interface StepReport {
  filled: number;
  failed: number;
  lastError: string | null;
}

/**
 * Wszystkie brakujące dane płyt w jednym przebiegu: okładki, zdjęcia płyt, numer i kraj, wykonawcy utworów,
 * strony winyli, gatunki i linki, artyści. To samo wydanie jest pobierane z MusicBrainz najwyżej raz. `isCancelled` kończy przebieg po
 * bieżącej płycie; to, co już pobrano, zostaje.
 */
export async function fillAll(
  db: ShelfDb,
  deps: FillAllDeps,
  onProgress: (p: FillAllProgress) => void,
  isCancelled: () => boolean = () => false,
): Promise<FillAllResult> {
  const releases = new Map<string, Promise<NewAlbum>>();
  const getRelease = (mbid: string) => {
    const cached = releases.get(mbid);
    if (cached) return cached;
    const release = deps.getRelease(mbid);
    releases.set(mbid, release);
    release.catch(() => releases.delete(mbid)); // błąd – kolejny krok może spróbować ponownie
    return release;
  };
  const getReleaseDetails = async (mbid: string) => {
    const r = await getRelease(mbid);
    return {
      genres: r.genres ?? [],
      spotifyUrl: r.spotifyUrl ?? null,
      youtubeUrl: r.youtubeUrl ?? null,
      releaseGroupMbid: r.releaseGroupMbid ?? null,
    };
  };

  const steps: { label: string; name: string; run: (on: FillProgress) => Promise<StepReport> }[] = [
    {
      label: 'Okładki',
      name: 'okładki',
      run: (on) =>
        fillMissingCovers(db, { downloadCover: deps.downloadCover, discard: deps.discardCover }, on, isCancelled),
    },
    {
      label: 'Zdjęcia płyt',
      name: 'zdjęcia płyt',
      run: (on) =>
        fillMissingDiscImages(
          db,
          { findDiscImage: deps.findDiscImage, download: deps.downloadDiscImage },
          on,
          isCancelled,
        ),
    },
    {
      label: 'Numer katalogowy i kraj',
      name: 'numer i kraj',
      run: (on) => fillReleaseInfo(db, { getRelease }, on, isCancelled),
    },
    {
      label: 'Wykonawcy utworów',
      name: 'wykonawcy utworów',
      run: (on) => fillTrackArtists(db, { getRelease }, on, isCancelled),
    },
    {
      label: 'Strony winyli',
      name: 'strony winyli',
      run: (on) => fillVinylSides(db, { getRelease }, on, isCancelled),
    },
    {
      label: 'Gatunki i linki',
      name: 'gatunki i linki',
      run: (on) =>
        fillMissingDetails(
          db,
          {
            getReleaseDetails,
            getReleaseGroupGenres: deps.getReleaseGroupGenres,
            getReleaseGroupLinks: deps.getReleaseGroupLinks,
          },
          on,
          isCancelled,
        ),
    },
    {
      label: 'Artyści',
      name: 'artyści',
      run: (on) =>
        fillMissingArtistImages(db, { fetchBio: deps.fetchBio, download: deps.downloadArtistImage }, on, isCancelled),
    },
  ];

  const result: FillAllResult = { filled: [], failed: 0, lastError: null, stopped: false };
  for (const step of steps) {
    if (isCancelled()) break;
    const report = await step.run((done, total) => {
      if (total > 0) onProgress({ label: step.label, done, total });
    });
    if (report.filled > 0) result.filled.push({ name: step.name, count: report.filled });
    result.failed += report.failed;
    result.lastError = report.lastError ?? result.lastError;
  }
  result.stopped = isCancelled();
  return result;
}

/** Podsumowanie przebiegu pod przyciskiem. */
export function fillAllMessage(r: FillAllResult): string {
  const parts: string[] = [];
  if (r.stopped) parts.push('Przerwano.');
  if (r.filled.length > 0) {
    parts.push(`Uzupełniono: ${r.filled.map((f) => `${f.name} ${f.count}`).join(', ')}.`);
  } else if (!r.stopped && r.failed === 0) {
    parts.push('Nie znalazłem nowych danych do uzupełnienia.');
  }
  if (r.failed > 0) parts.push(`Nie udało się: ${r.failed}${r.lastError ? ` (${r.lastError})` : ''}.`);
  return parts.join(' ');
}

export interface FillAllState {
  running: boolean;
  stopping: boolean;
  progress: FillAllProgress | null;
  message: string | null;
}

export interface FillAllRunner {
  /** Uruchamia przebieg; gdy już trwa, zwraca trwający. */
  start(db: ShelfDb, deps: FillAllDeps): Promise<void>;
  stop(): void;
  getSnapshot(): FillAllState;
  subscribe(listener: () => void): () => void;
}

/** Przebieg poza ekranem: trwa po wyjściu z „Uzupełnij dane płyt”, a ponownie otwarty ekran widzi postęp i wynik. */
export function createFillAllRunner(): FillAllRunner {
  let state: FillAllState = { running: false, stopping: false, progress: null, message: null };
  let running: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  const emit = (patch: Partial<FillAllState>) => {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  };
  return {
    start(db, deps) {
      if (running) return running;
      emit({ running: true, stopping: false, progress: null, message: null });
      running = fillAll(
        db,
        deps,
        (progress) => emit({ progress }),
        () => state.stopping,
      )
        .then(fillAllMessage, (e: unknown) => `Coś poszło nie tak: ${e instanceof Error ? e.message : String(e)}`)
        .then((message) => {
          running = null;
          emit({ running: false, stopping: false, progress: null, message });
        });
      return running;
    },
    stop() {
      if (state.running) emit({ stopping: true });
    },
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const fillAllRunner = createFillAllRunner();

export function useFillAll(runner: FillAllRunner = fillAllRunner): FillAllState {
  return useSyncExternalStore(runner.subscribe, runner.getSnapshot, runner.getSnapshot);
}
