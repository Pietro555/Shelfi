import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { decode } from 'jpeg-js';

import { pickSpineColor } from './pickColor';

/** Okładka zmniejszana do takiego kwadratu: wystarczy do koloru, a dekodowanie w JS trwa chwilę. */
const SAMPLE = 24;

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Kolor grzbietu z pliku okładki: `expo-image-manipulator` (jest w Expo Go) zmniejsza obraz do 24×24 JPEG,
 * a `jpeg-js` (czysty JS) daje piksele. Zwraca `#rrggbb` albo `null`.
 */
export async function computeCoverColor(coverPath: string): Promise<string | null> {
  const context = ImageManipulator.manipulate(coverPath);
  let saved;
  try {
    const image = await context.resize({ width: SAMPLE, height: SAMPLE }).renderAsync();
    try {
      saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 1, base64: true });
    } finally {
      image.release();
    }
  } finally {
    context.release();
  }
  if (saved.uri.startsWith('file:')) {
    try {
      new File(saved.uri).delete();
    } catch {
      // plik tymczasowy w pamięci podręcznej – system i tak go kiedyś usunie
    }
  }
  if (!saved.base64) return null;
  const { data } = decode(base64ToBytes(saved.base64), { useTArray: true, formatAsRGBA: true });
  return pickSpineColor(data);
}
