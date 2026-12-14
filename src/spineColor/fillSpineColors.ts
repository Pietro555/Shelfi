import { and, eq, isNotNull, isNull } from 'drizzle-orm';

import { albums } from '@/db/schema';
import type { ShelfDb } from '@/db/types';

/** Kolor grzbietu z pliku okładki (`#rrggbb`) albo `null`, gdy się nie da. */
export type ComputeSpineColor = (coverPath: string) => Promise<string | null>;

/** Wyniki zapisujemy paczkami: każdy zapis odświeża półkę, więc nie po jednej płycie. */
const BATCH = 25;

/**
 * Liczy kolor grzbietu płytom, które mają okładkę, a koloru jeszcze nie (np. dodanym przed tą funkcją
 * albo po zmianie okładki). Okładka, z której koloru policzyć się nie da, dostaje '' (paleta wg artysty),
 * żeby nie liczyć jej przy każdym uruchomieniu. Nie zmienia daty edycji. Zwraca liczbę sprawdzonych płyt.
 */
export async function fillSpineColors(db: ShelfDb, compute: ComputeSpineColor): Promise<number> {
  const missing = db
    .select({ id: albums.id, coverPath: albums.coverPath })
    .from(albums)
    .where(and(isNotNull(albums.coverPath), isNull(albums.spineColor)))
    .all();

  let pending: { id: string; coverPath: string; color: string }[] = [];
  const flush = () => {
    if (pending.length === 0) return;
    const batch = pending;
    pending = [];
    db.transaction((tx) => {
      // Okładka mogła się zmienić w trakcie liczenia – wtedy kolor starej nie pasuje.
      for (const { id, coverPath, color } of batch) {
        tx.update(albums)
          .set({ spineColor: color })
          .where(and(eq(albums.id, id), eq(albums.coverPath, coverPath), isNull(albums.spineColor)))
          .run();
      }
    });
  };

  for (const { id, coverPath } of missing) {
    let color: string | null = null;
    try {
      color = await compute(coverPath!);
    } catch {
      color = null;
    }
    pending.push({ id, coverPath: coverPath!, color: color ?? '' });
    if (pending.length >= BATCH) flush();
  }
  flush();
  return missing.length;
}
