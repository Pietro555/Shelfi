import { eq } from 'drizzle-orm';

import { albums } from '@/db/schema';
import type { ShelfDb } from '@/db/types';

import { compareManual } from './filterShelf';
import { listShelf } from './repository';

/**
 * Kolejność po przesunięciu: `moving` (w dotychczasowej kolejności) staje przed `beforeId`, a `null` – na końcu.
 * Gdy cel sam jest przesuwany, płyty stają przed najbliższą nieprzesuwaną płytą za nim.
 */
export function reorderIds(order: string[], moving: ReadonlySet<string>, beforeId: string | null): string[] {
  const moved = order.filter((id) => moving.has(id));
  let anchor: string | null = null;
  if (beforeId !== null) {
    const from = order.indexOf(beforeId);
    anchor = from < 0 ? null : (order.slice(from).find((id) => !moving.has(id)) ?? null);
  }
  const rest = order.filter((id) => !moving.has(id));
  const at = anchor === null ? rest.length : rest.indexOf(anchor);
  return [...rest.slice(0, at), ...moved, ...rest.slice(at)];
}

/**
 * Przesuwa płyty na półce („Moja kolejność”) przed płytę `beforeId` albo na koniec (`null`).
 * Zapisuje miejsce każdej płyty (1, 2, 3…; tylko zmienione wiersze), więc pierwsze przesunięcie utrwala dotychczasową kolejność.
 * Zmiana liczy się jako edycja, żeby kolejność trafiła do kopii zapasowej. Jedna transakcja; zwraca liczbę przesuniętych płyt.
 */
export function moveAlbums(db: ShelfDb, ids: string[], beforeId: string | null, now: number = Date.now()): number {
  const items = listShelf(db).sort(compareManual);
  const order = items.map((item) => item.id);
  const current = new Map(items.map((item) => [item.id, item.shelfOrder ?? null]));
  const known = new Set(order);
  const moving = new Set(ids.filter((id) => known.has(id)));
  if (moving.size === 0) return 0;
  const next = reorderIds(order, moving, beforeId);
  db.transaction((tx) => {
    next.forEach((id, i) => {
      if (current.get(id) === i + 1) return;
      tx.update(albums)
        .set({ shelfOrder: i + 1, updatedAt: now })
        .where(eq(albums.id, id))
        .run();
    });
  });
  return moving.size;
}
