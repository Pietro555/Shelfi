import { eq } from 'drizzle-orm';

import { artists } from '@/db/schema';
import type { ShelfDb } from '@/db/types';

/** Opis i zdjęcie artysty zapisane już w bazie. */
export interface KnownArtist {
  bio: string;
  bioLang: string | null;
  bioSourceUrl: string | null;
  imagePath: string | null;
}

/** Artysta z opisem w bazie (po `mbid`) – podgląd bierze go stąd zamiast z sieci. Bez opisu = `null`. */
export function findKnownArtist(db: ShelfDb, mbid: string): KnownArtist | null {
  const row = db
    .select({
      bio: artists.bio,
      bioLang: artists.bioLang,
      bioSourceUrl: artists.bioSourceUrl,
      imagePath: artists.imagePath,
    })
    .from(artists)
    .where(eq(artists.mbid, mbid))
    .get();
  if (!row?.bio) {
    return null;
  }
  return { bio: row.bio, bioLang: row.bioLang, bioSourceUrl: row.bioSourceUrl, imagePath: row.imagePath };
}
