import { albums } from '@/db/schema';
import type { ShelfDb } from '@/db/types';

import {
  genreStats,
  monthlyGrowth,
  topLabels,
  type GenreStats,
  type MonthCount,
  type NameCount,
} from './collectionStats';
import { computeStats, countArtists, topArtists, type ShelfStats } from './stats';

export interface CollectionStats {
  stats: ShelfStats;
  artists: number;
  top: NameCount[];
  genres: GenreStats;
  labels: NameCount[];
  months: MonthCount[];
}

/** Wszystko dla ekranu statystyk. Formaty i dekady z dwóch kolumn – bez wczytywania utworów całej półki. */
export function loadCollectionStats(db: ShelfDb, now: number = Date.now()): CollectionStats {
  return {
    stats: computeStats(db.select({ year: albums.year, format: albums.format }).from(albums).all()),
    artists: countArtists(db),
    top: topArtists(db),
    genres: genreStats(db),
    labels: topLabels(db),
    months: monthlyGrowth(db, now),
  };
}
