import { downloadDiscImage, fetchBioInBackground, findDiscImage, musicBrainz } from '@/add/services';
import { deleteCoverFile, downloadCoverFile, downloadImageFile } from '@/covers/coverFiles';
import { downloadCover } from '@/covers/covers';
import { isOfflineMode } from '@/offline/offlineMode';

import type { ExtrasQueueDeps } from './extrasQueue';
import type { FillAllDeps } from './fillAll';

/** Wszystkie zapytania MusicBrainz idą tu przez `background`, więc ustępują wyszukiwaniu i dodawaniu płyt. */
const mb = musicBrainz.background;

const files = {
  downloadCover: (urls: string[]) => downloadCover(urls, { download: downloadCoverFile }),
  findDiscImage,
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

export const fillAllDeps: FillAllDeps = {
  ...files,
  discardCover: deleteCoverFile,
  getRelease: mb.getRelease,
  getReleaseGroupGenres: mb.getReleaseGroupGenres,
  getReleaseGroupLinks: mb.getReleaseGroupLinks,
};
