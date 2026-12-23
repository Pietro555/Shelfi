import { eq, inArray, sql } from 'drizzle-orm';

import { albumArtists, albums, artists } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import { foldText } from '@/shelf/filterShelf';

export interface MergeSource {
  id: string;
  name: string;
}

export interface MergeTarget {
  id: string;
  name: string;
  mbid: string | null;
  albumCount: number;
}

const fold = (text: string) => foldText(text.trim());
const collator = new Intl.Collator('pl', { sensitivity: 'base' });

/** Artyści do scalenia z ekranu artysty: ręczni (bez MusicBrainz) o tej samej nazwie. Pusta lista = bez opcji. */
export function findMergeSources(db: ShelfDb, name: string): MergeSource[] {
  const key = fold(name);
  return db
    .select({ id: artists.id, name: artists.name, mbid: artists.mbid })
    .from(artists)
    .all()
    .filter((a) => !a.mbid && fold(a.name) === key)
    .map(({ id, name: n }) => ({ id, name: n }));
}

/** Wspólne słowa i zawieranie nazw – „Linkin Prak” jest bliżej „Linkin Park” niż „Kazik”. */
function similarity(a: string, b: string): number {
  if (a.includes(b) || b.includes(a)) return 2;
  const words = new Set(a.split(/\s+/).filter(Boolean));
  return b.split(/\s+/).some((w) => words.has(w)) ? 1 : 0;
}

/**
 * Artyści, z którymi można połączyć `sources`: pozostali, z liczbą płyt, filtrowani fragmentem nazwy (bez wielkości
 * liter i ogonków). Podobne nazwy na górze, dalej alfabetycznie.
 */
export function listMergeTargets(db: ShelfDb, sources: MergeSource[], query: string): MergeTarget[] {
  const excluded = new Set(sources.map((s) => s.id));
  const sourceKey = sources[0] ? fold(sources[0].name) : '';
  const q = fold(query);
  const counts = new Map(
    db
      .select({ artistId: albumArtists.artistId, n: sql<number>`count(distinct ${albumArtists.albumId})` })
      .from(albumArtists)
      .groupBy(albumArtists.artistId)
      .all()
      .map((r) => [r.artistId, r.n]),
  );
  return db
    .select({ id: artists.id, name: artists.name, mbid: artists.mbid })
    .from(artists)
    .all()
    .filter((a) => !excluded.has(a.id) && (!q || fold(a.name).includes(q)))
    .map((a) => ({ ...a, albumCount: counts.get(a.id) ?? 0, score: similarity(sourceKey, fold(a.name)) }))
    .sort((a, b) => b.score - a.score || collator.compare(a.name, b.name))
    .map(({ score: _score, ...t }) => t);
}

const OPTIONAL_FIELDS = ['sortName', 'type', 'country', 'lifeSpan', 'bio', 'bioLang', 'bioSourceUrl'] as const;

/**
 * Przenosi płyty artystów `sources` do `targetId` i usuwa duplikaty (jedna transakcja). Brakujące dane (zdjęcie,
 * opis, kraj…) wybrany artysta przejmuje od duplikatu. Zwraca pliki zdjęć duplikatów do usunięcia.
 */
export function mergeArtists(db: ShelfDb, sources: MergeSource[], targetId: string): string[] {
  const sourceIds = sources.map((s) => s.id).filter((id) => id !== targetId);
  if (sourceIds.length === 0) {
    throw new Error('Nie ma czego łączyć');
  }
  return db.transaction((tx) => {
    const target = tx.select().from(artists).where(eq(artists.id, targetId)).get();
    if (!target) {
      throw new Error('Nie znaleziono artysty');
    }
    const updates: Partial<typeof artists.$inferInsert> = {};
    const unusedFiles: string[] = [];
    let imagePath = target.imagePath;
    for (const source of tx.select().from(artists).where(inArray(artists.id, sourceIds)).all()) {
      for (const field of OPTIONAL_FIELDS) {
        if (target[field] == null && updates[field] == null && source[field] != null) {
          updates[field] = source[field];
        }
      }
      if (source.imagePath && !imagePath) {
        imagePath = source.imagePath;
        updates.imagePath = source.imagePath;
      } else if (source.imagePath && source.imagePath !== imagePath) {
        unusedFiles.push(source.imagePath);
      }
    }
    if (Object.keys(updates).length > 0) {
      tx.update(artists)
        .set({ ...updates, updatedAt: Date.now() })
        .where(eq(artists.id, targetId))
        .run();
    }
    // Płyty zmieniły artystę – liczy się to jako edycja (automatyczna kopia i przypomnienie).
    const moved = tx
      .select({ id: albumArtists.albumId })
      .from(albumArtists)
      .where(inArray(albumArtists.artistId, sourceIds));
    tx.update(albums).set({ updatedAt: Date.now() }).where(inArray(albums.id, moved)).run();
    tx.update(albumArtists).set({ artistId: targetId }).where(inArray(albumArtists.artistId, sourceIds)).run();
    tx.delete(artists).where(inArray(artists.id, sourceIds)).run();
    return unusedFiles;
  });
}
