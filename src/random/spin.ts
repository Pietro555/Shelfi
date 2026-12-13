import type { ShelfItem } from '@/shelf/types';

/**
 * Klatki animacji losowania: przypadkowe płyty z puli, na końcu wylosowana.
 * Sąsiednie klatki są różne, gdy w puli jest więcej niż jedna płyta (inaczej okładka „stoi”).
 */
export function spinFrames(
  candidates: ShelfItem[],
  final: ShelfItem,
  count: number,
  random: () => number = Math.random,
): ShelfItem[] {
  const frames: ShelfItem[] = new Array(count);
  frames[count - 1] = final;
  for (let i = count - 2; i >= 0; i--) {
    const next = frames[i + 1];
    const pool = candidates.length > 1 ? candidates.filter((c) => c.id !== next.id) : candidates;
    frames[i] = pool[Math.min(Math.floor(random() * pool.length), pool.length - 1)];
  }
  return frames;
}

const FIRST_MS = 50;
const LAST_MS = 280;

/** Odstępy między klatkami w ms: zaczyna szybko i zwalnia (kwadratowo), jak koło fortuny. */
export function spinDelays(count: number): number[] {
  return Array.from({ length: count }, (_, i) => {
    const t = count > 1 ? i / (count - 1) : 1;
    return Math.round(FIRST_MS + (LAST_MS - FIRST_MS) * t * t);
  });
}
