import { limitTime } from '@/add/releaseExtras';
import { downloadDiscImage, fetchBioInBackground, findDiscImageInBackground, musicBrainz } from '@/add/services';
import { deleteCoverFile, downloadCoverFile, downloadImageFile } from '@/covers/coverFiles';
import { downloadCover } from '@/covers/covers';
import { isOfflineMode } from '@/offline/offlineMode';

import type { ExtrasQueueDeps } from './extrasQueue';
import type { FillAllDeps } from './fillAll';

/** Wszystkie zapytania MusicBrainz idą tu przez `background`, więc ustępują wyszukiwaniu i dodawaniu płyt. */
const mb = musicBrainz.background;

const files = {
  downloadCover: (urls: string[]) => downloadCover(urls, { download: downloadCoverFile }),
  findDiscImage: findDiscImageInBackground,
  downloadDiscImage,
  fetchBio: fetchBioInBackground,
  downloadArtistImage: (url: string) => downloadImageFile(url, 'artist'),
};

export const extrasQueueDeps: ExtrasQueueDeps = {
  ...files,
  fetchReleaseGroupGenres: mb.getReleaseGroupGenres,
  fetchReleaseGroupLinks: mb.getReleaseGroupLinks,
  deleteFile: deleteCoverFile,
  isOffline: () => isOfflineMode(),
};

/** Pobieranie plików samo nie ma limitu czasu, a jeden zawieszony obraz zatrzymałby cały przebieg. */
const limited =
  <A>(download: (arg: A) => Promise<string | null>) =>
  (arg: A) =>
    limitTime(() => download(arg), 60_000, deleteCoverFile);

export const fillAllDeps: FillAllDeps = {
  ...files,
  downloadCover: limited(files.downloadCover),
  downloadDiscImage: limited(files.downloadDiscImage),
  downloadArtistImage: limited(files.downloadArtistImage),
  discardCover: deleteCoverFile,
  getRelease: mb.getRelease,
  getReleaseGroupGenres: mb.getReleaseGroupGenres,
  getReleaseGroupLinks: mb.getReleaseGroupLinks,
};
