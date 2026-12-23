import { extrasDeps, loadRelease, musicBrainz } from '@/add/services';
import { loadCover } from '@/add/releaseExtras';
import { deleteCoverFile } from '@/covers/coverFiles';
import type { ShelfDb } from '@/db/types';
import { extrasQueue } from '@/enrich/extrasQueue';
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
    search: (query) => musicBrainz.searchReleases(query),
  };
}

/** Dodawanie znalezionych płyt: okładka od razu, pozostałe dodatki przez trwałą kolejkę w tle. */
export function addFoundDeps(db: ShelfDb): AddFoundDeps {
  const extras = extrasDeps(db);
  return {
    loadRelease,
    loadCover: (album, on) => loadCover(album, extras, on),
    addAlbum: (album) => addAlbum(db, album, Date.now(), deleteCoverFile),
    deleteFile: deleteCoverFile,
    queueExtras: extrasQueue.add,
  };
}
