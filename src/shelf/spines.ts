import { foldText } from './filterShelf';
import type { AlbumFormat } from './types';

/** Szerokość grzbietu i odstęp między grzbietami (dp). */
export const SPINE_WIDTH = 32;
export const SPINE_GAP = 2;
/** Grubość deski pod grzbietami razem z odstępem do następnej deski (dp). */
export const SHELF_BOARD = 24;

const HEIGHT: Record<AlbumFormat, number> = { CD: 190, VINYL: 240, OTHER: 190 };
const MARK: Record<AlbumFormat, string> = { CD: 'CD', VINYL: 'LP', OTHER: '' };

/** Ciemne, nasycone barwy: biały napis czytelny w każdym motywie. */
export const SPINE_PALETTE: readonly string[] = [
  '#8E3B46',
  '#2F5D8A',
  '#3D7A5A',
  '#A8582A',
  '#5A4A8C',
  '#3A3A3A',
  '#8A7420',
  '#7A3E7A',
  '#1F6F78',
  '#9C2F2F',
  '#4B5563',
  '#58761F',
];

/** Kolor grzbietu z nazwy artysty: płyty jednego artysty mają ten sam kolor. */
export function spineColor(artist: string): string {
  let hash = 0;
  for (const ch of foldText(artist.trim())) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return SPINE_PALETTE[Math.abs(hash) % SPINE_PALETTE.length];
}

export function spineHeight(format: AlbumFormat): number {
  return HEIGHT[format];
}

/** Skrót formatu na dole grzbietu („Inne” bez skrótu). */
export function spineMark(format: AlbumFormat): string {
  return MARK[format];
}

/** Ile grzbietów mieści się na desce o danej szerokości (co najmniej 1). */
export function spinesPerShelf(width: number): number {
  return Math.max(1, Math.floor((width + SPINE_GAP) / (SPINE_WIDTH + SPINE_GAP)));
}

/** Płyty podzielone na deski po `perShelf`. */
export function shelfRows<T>(items: T[], perShelf: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += perShelf) rows.push(items.slice(i, i + perShelf));
  return rows;
}

/** Wysokość deski: najwyższy grzbiet + deska. Znana z góry, więc lista nie musi niczego mierzyć. */
export function shelfRowHeight(row: { format: AlbumFormat }[]): number {
  return Math.max(...row.map((item) => spineHeight(item.format))) + SHELF_BOARD;
}
