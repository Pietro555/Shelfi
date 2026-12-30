import { extrasDeps, loadRelease, musicBrainz } from '@/add/services';
import { loadCover } from '@/add/releaseExtras';
import { deleteCoverFile } from '@/covers/coverFiles';
import type { ShelfDb } from '@/db/types';
import { extrasQueue } from '@/enrich/extrasQueue';
import { assertInternet } from '@/offline/internet';
import { addAlbum, findAlbumByBarcode } from '@/shelf/repository';

import type { AddFoundDeps } from './addFound';
import type { ResolveDeps } from './resolveItem';

/** Wyszukiwanie kodu z listy: najpierw półka (offline), potem MusicBrainz (wspólna kolejka 1 zapytanie/s). */
export function resolveDeps(db: ShelfDb): ResolveDeps {
  return {
    findOnShelf: (barcode) => {
      const hit = findAlbumByBarcode(db, barcode);
      return hit ? { id: hit.id, title: hit.title, artistCredit: hit.artistCredit } : null;
    },
    search: async (query) => {
      await assertInternet();
      return musicBrainz.searchReleases(query);
    },
  };
}

/** Przy dodawaniu z listy na okładkę czekamy krótko: gdy się nie uda, dociąga ją kolejka w tle. */
const COVER_TIMEOUT_MS = 10_000;

/** Dodawanie znalezionych płyt: okładka od razu, pozostałe dodatki przez trwałą kolejkę w tle. */
export function addFoundDeps(db: ShelfDb): AddFoundDeps {
  const extras = extrasDeps(db);
  return {
    loadRelease,
    loadCover: (album, on) => loadCover(album, { ...extras, timeoutMs: COVER_TIMEOUT_MS }, on),
    addAlbum: (album) => addAlbum(db, album, Date.now(), deleteCoverFile),
    deleteFile: deleteCoverFile,
    queueExtras: extrasQueue.add,
  };
}
