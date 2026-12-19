import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { coversDir } from '@/covers/coverFiles';
import { newId } from '@/db/id';
import { SPINE_PALETTE } from '@/shelf/spines';

import { makeBmp } from './bmp';

const BASE_SIZE = 48;
/** Jak okładki z Cover Art Archive (front-500). */
const COVER_SIZE = 500;

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Wzór: kolor z palety grzbietów, ukośny gradient i pasy – każdy wzór inny. */
async function baseCover(index: number): Promise<File> {
  const [r, g, b] = hexRgb(SPINE_PALETTE[index % SPINE_PALETTE.length]);
  const bmp = makeBmp(BASE_SIZE, BASE_SIZE, (x, y) => {
    const light = (x + y) / (2 * BASE_SIZE);
    const stripe = Math.floor((x + index * 3) / (4 + (index % 5))) % 2 === 0 ? 1 : 0.7;
    const k = (0.5 + light) * stripe;
    return [Math.min(255, r * k), Math.min(255, g * k), Math.min(255, b * k)];
  });
  const source = new File(Paths.cache, `test-cover-${index}.bmp`);
  source.writeSync(bmp);
  const context = ImageManipulator.manipulate(source.uri);
  try {
    const image = await context.resize({ width: COVER_SIZE, height: COVER_SIZE }).renderAsync();
    try {
      const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
      return new File(saved.uri);
    } finally {
      image.release();
    }
  } finally {
    context.release();
    source.delete();
  }
}

/**
 * Pliki okładek dla płyt testowych: kilkanaście wzorów JPEG 500×500, każdy skopiowany pod osobną nazwą,
 * żeby telefon dekodował każdą okładkę osobno (jak w prawdziwej kolekcji).
 */
export async function createTestCovers(count: number, patterns = SPINE_PALETTE.length): Promise<string[]> {
  const bases: File[] = [];
  for (let i = 0; i < patterns; i++) bases.push(await baseCover(i));
  const dir = coversDir();
  const paths: string[] = [];
  try {
    for (let i = 0; i < count; i++) {
      const target = new File(dir, `cover-test-${newId()}.jpg`);
      bases[i % bases.length].copySync(target);
      paths.push(target.uri);
    }
  } finally {
    for (const base of bases) if (base.exists) base.delete();
  }
  return paths;
}
