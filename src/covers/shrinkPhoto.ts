/** Dłuższy bok zapisywanej okładki: ostra na całym ekranie, a plik kilkanaście razy mniejszy niż zdjęcie z aparatu. */
export const MAX_COVER_SIDE = 1000;

/**
 * Zmniejsza zdjęcie okładki z aparatu lub galerii. Małe zdjęcie zostaje bez zmian, a gdy zmniejszenie się nie uda,
 * używany jest oryginał.
 */
export async function shrinkPhoto(photo: { uri: string; width: number; height: number }): Promise<string> {
  if (Math.max(photo.width, photo.height) <= MAX_COVER_SIDE) return photo.uri;
  try {
    type Manipulator = typeof import('expo-image-manipulator');
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- leniwe ładowanie modułu natywnego
    const { ImageManipulator, SaveFormat }: Manipulator = require('expo-image-manipulator');
    const context = ImageManipulator.manipulate(photo.uri);
    try {
      const side = photo.width >= photo.height ? { width: MAX_COVER_SIDE } : { height: MAX_COVER_SIDE };
      const image = await context.resize(side).renderAsync();
      try {
        return (await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 })).uri;
      } finally {
        image.release();
      }
    } finally {
      context.release();
    }
  } catch {
    return photo.uri;
  }
}
