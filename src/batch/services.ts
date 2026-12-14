import { extrasDeps, loadRelease, musicBrainz } from '@/add/services';
import { loadExtras } from '@/add/releaseExtras';
import { deleteCoverFile } from '@/covers/coverFiles';
import type { ShelfDb } from '@/db/types';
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

/** Dodawanie znalezionych płyt z tymi samymi dodatkami co pojedynczy podgląd. */
export function addFoundDeps(db: ShelfDb): AddFoundDeps {
  const extras = extrasDeps(db);
  return {
    loadRelease,
    loadExtras: (album, on) => loadExtras(album, extras, on),
    addAlbum: (album) => addAlbum(db, album, Date.now(), deleteCoverFile),
    deleteFile: deleteCoverFile,
  };
}
