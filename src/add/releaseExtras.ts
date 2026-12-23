import type { ArtistBio } from '@/artistBio/artistBio';
import { coverUrls } from '@/covers/covers';
import { NetworkError } from '@/musicbrainz/client';
import { topGenres } from '@/musicbrainz/genres';
import type { StreamingLinks } from '@/musicbrainz/streamingLinks';
import type { MbGenre } from '@/musicbrainz/types';
import type { NewAlbum } from '@/shelf/types';

import type { KnownArtist } from './knownArtist';

/** Wynik jednego dodatku podglądu, stosowany do albumu przez `applyExtrasPatch`. */
export type ExtrasPatch =
  | { kind: 'cover'; path: string | null }
  | { kind: 'disc'; path: string | null }
  | { kind: 'genres'; genres: string[] }
  /** Linki z innych wydań grupy – uzupełniają tylko brakujące. */
  | { kind: 'links'; spotifyUrl: string | null; youtubeUrl: string | null }
  | {
      kind: 'artist';
      mbid: string;
      bio: string;
      bioLang: string | null;
      bioSourceUrl: string | null;
      imagePath: string | null;
    };

export interface ExtrasDeps {
  /** Artysta z opisem już w bazie albo `null`. */
  knownArtist: (mbid: string) => KnownArtist | null;
  fetchBio: (mbid: string) => Promise<ArtistBio | null>;
  /** Pobiera zdjęcie artysty do pliku; `null` albo wyjątek = bez zdjęcia. */
  downloadArtistImage: (url: string) => Promise<string | null>;
  downloadCover: (urls: string[]) => Promise<string | null>;
  /** Adres zdjęcia płyty (Cover Art Archive) albo `null`. */
  findDiscImage: (mbid: string) => Promise<string | null>;
  downloadDiscImage: (url: string) => Promise<string | null>;
  /** Gatunki grupy wydań (MusicBrainz). */
  fetchReleaseGroupGenres: (releaseGroupMbid: string) => Promise<MbGenre[]>;
  /** Linki do odsłuchu z wszystkich wydań grupy (MusicBrainz). */
  fetchReleaseGroupLinks: (releaseGroupMbid: string) => Promise<StreamingLinks>;
  /** Limit czasu jednego dodatku (pobieranie plików samo go nie ma); domyślnie 20 s. */
  timeoutMs?: number;
}

/** Pobieranie plików samo nie ma limitu czasu. */
const DOWNLOAD_TIMEOUT_MS = 20000;

export interface ExtrasHandlers {
  patch: (p: ExtrasPatch) => void;
  /** Plik pobrany do podglądu (do skasowania, gdy płyta nie zostanie dodana). Pliki z bazy tu nie trafiają. */
  file: (path: string) => void;
  /** Plik, który dotarł po limicie czasu: nie trafił do albumu, więc do skasowania od razu. */
  discard: (path: string) => void;
}

/**
 * Wynik pobierania z limitem czasu. Po limicie rzuca `NetworkError`, a spóźniony plik trafia do `late`
 * (do skasowania).
 */
export function limitTime(
  start: () => Promise<string | null>,
  ms: number,
  late: (path: string) => void,
): Promise<string | null> {
  return new Promise((resolve, reject) => {
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      reject(new NetworkError(`Pobieranie trwało ponad ${Math.round(ms / 1000)} s`, true));
    }, ms);
    // `async`: wyjątek rzucony od razu przez `start` też trafia do obsługi błędu.
    (async () => start())().then(
      (path) => {
        clearTimeout(timer);
        if (!timedOut) resolve(path);
        else if (path) late(path);
      },
      (e: unknown) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

/** Jak `limitTime`, ale każdy błąd to `null` (dodatki podglądu są opcjonalne). */
function withTimeout(
  start: () => Promise<string | null>,
  ms: number,
  late: (path: string) => void,
): Promise<string | null> {
  return limitTime(start, ms, late).catch(() => null);
}

/** Sama okładka (łatka z `null`, gdy jej nie ma) – tyle wystarcza, żeby płyta z listy skanów trafiła na półkę. */
export async function loadCover(
  album: NewAlbum,
  deps: Pick<ExtrasDeps, 'downloadCover' | 'timeoutMs'>,
  on: ExtrasHandlers,
): Promise<void> {
  const mbid = album.mbid ?? null;
  const path = mbid
    ? await withTimeout(
        () => deps.downloadCover(coverUrls(mbid, album.releaseGroupMbid ?? null)),
        deps.timeoutMs ?? DOWNLOAD_TIMEOUT_MS,
        on.discard,
      )
    : null;
  if (path) on.file(path);
  on.patch({ kind: 'cover', path });
}

/**
 * Okładka, zdjęcie płyty i opisy artystów – wszystko naraz, zaraz po pobraniu wydania. Każdy wynik trafia do
 * `on.patch`, gdy tylko dotrze. Dodatki są opcjonalne: błąd kończy się łatką z `null` (albo brakiem łatki
 * artysty), więc zwracana obietnica nigdy nie jest odrzucana.
 */
export async function loadExtras(album: NewAlbum, deps: ExtrasDeps, on: ExtrasHandlers): Promise<void> {
  const keep = (path: string | null) => {
    if (path) on.file(path);
    return path;
  };
  const mbid = album.mbid ?? null;
  const ms = deps.timeoutMs ?? DOWNLOAD_TIMEOUT_MS;
  const limited = (task: () => Promise<string | null>) => withTimeout(task, ms, on.discard);

  const cover = loadCover(album, deps, on);

  const disc = (async () => {
    const path = mbid
      ? await limited(async () => {
          const url = await deps.findDiscImage(mbid);
          return url ? deps.downloadDiscImage(url) : null;
        })
      : null;
    on.patch({ kind: 'disc', path: keep(path) });
  })();

  // Gatunki grupy wydań zastępują gatunki wydania; błąd = bez łatki (zostaje „nie sprawdzano”, do uzupełnienia).
  const rgMbid = album.releaseGroupMbid ?? null;
  const genres = (async () => {
    if (!rgMbid) return;
    try {
      const top = topGenres(await deps.fetchReleaseGroupGenres(rgMbid));
      on.patch({ kind: 'genres', genres: top.length ? top : (album.genres ?? []) });
    } catch {
      // bez łatki
    }
  })();

  // Linki Spotify/YouTube są zwykle przy wydaniu cyfrowym, a nie przy CD/winylu – szukamy w całej grupie.
  const links = (async () => {
    if (!rgMbid || (album.spotifyUrl && album.youtubeUrl)) return;
    try {
      on.patch({ kind: 'links', ...(await deps.fetchReleaseGroupLinks(rgMbid)) });
    } catch {
      // bez łatki – zostaje wyszukiwanie
    }
  })();

  // Każdy artysta raz, nawet gdy występuje w opisie kilka razy („X feat. X”).
  const artistMbids = [...new Set(album.artists.map((c) => c.artist.mbid).filter((m): m is string => !!m))];
  const bios = artistMbids.map(async (artistMbid) => {
    let known: KnownArtist | null = null;
    try {
      known = deps.knownArtist(artistMbid);
    } catch {
      known = null; // błąd odczytu bazy – pobieramy jak nowego
    }
    if (known) {
      on.patch({ kind: 'artist', mbid: artistMbid, ...known });
      return;
    }
    const bio = await deps.fetchBio(artistMbid).catch(() => null);
    if (!bio) return;
    const { imageUrl, ...text } = bio;
    const imagePath = imageUrl ? await limited(() => deps.downloadArtistImage(imageUrl)) : null;
    on.patch({ kind: 'artist', mbid: artistMbid, ...text, imagePath: keep(imagePath) });
  });

  await Promise.all([cover, disc, genres, links, ...bios]);
}

/** Album z zastosowanym wynikiem dodatku (bez mutowania wejścia). */
export function applyExtrasPatch(album: NewAlbum, p: ExtrasPatch): NewAlbum {
  switch (p.kind) {
    case 'cover':
      return { ...album, coverPath: p.path };
    case 'disc':
      return { ...album, discImagePath: p.path };
    case 'genres':
      return { ...album, genres: p.genres };
    case 'links':
      return {
        ...album,
        spotifyUrl: album.spotifyUrl ?? p.spotifyUrl,
        youtubeUrl: album.youtubeUrl ?? p.youtubeUrl,
      };
    case 'artist': {
      const { kind: _kind, mbid, ...fields } = p;
      return {
        ...album,
        artists: album.artists.map((c) => (c.artist.mbid === mbid ? { ...c, artist: { ...c.artist, ...fields } } : c)),
      };
    }
  }
}
