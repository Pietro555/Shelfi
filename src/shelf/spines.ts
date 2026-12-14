import { foldText } from './filterShelf';
import type { AlbumFormat } from './types';

/** Odstęp między grzbietami (dp). */
export const SPINE_GAP = 2;
/** Miejsce na deskę poza grzbietami: odstęp nad najwyższym grzbietem, deska i odstęp do następnej deski (dp). */
export const SHELF_BOARD = 36;

const HEIGHT: Record<AlbumFormat, number> = { CD: 190, VINYL: 240, OTHER: 190 };
/** Pudełko CD grubsze, kartonowa okładka winyla cieńsza. */
const WIDTH: Record<AlbumFormat, number> = { CD: 30, VINYL: 20, OTHER: 30 };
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

export function spineWidth(format: AlbumFormat): number {
  return WIDTH[format];
}

/** Płyty ułożone na deskach o szerokości `width`: kolejno, póki się mieszczą (co najmniej jedna na desce). */
export function packShelfRows<T extends { format: AlbumFormat }>(items: T[], width: number): T[][] {
  const rows: T[][] = [];
  let row: T[] = [];
  let used = 0;
  for (const item of items) {
    const w = spineWidth(item.format);
    const next = row.length === 0 ? w : used + SPINE_GAP + w;
    if (row.length > 0 && next > width) {
      rows.push(row);
      row = [item];
      used = w;
    } else {
      row.push(item);
      used = next;
    }
  }
  if (row.length > 0) rows.push(row);
  return rows;
}

/** Numer deski każdej płyty (w kolejności listy) – dla indeksu A–Z. */
export function rowIndexes(rows: unknown[][]): number[] {
  return rows.flatMap((row, i) => row.map(() => i));
}

/** Kolor `#rrggbb` przyciemniony (`amount` < 0, do czerni przy -1) albo rozjaśniony (> 0, do bieli przy 1). */
export function shadeColor(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const channel = (c: number) => Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount);
  return `#${[n >> 16, (n >> 8) & 255, n & 255]
    .map((c) =>
      Math.max(0, Math.min(255, channel(c)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** Wysokość deski: najwyższy grzbiet + deska. Znana z góry, więc lista nie musi niczego mierzyć. */
export function shelfRowHeight(row: { format: AlbumFormat }[]): number {
  return Math.max(...row.map((item) => spineHeight(item.format))) + SHELF_BOARD;
}
