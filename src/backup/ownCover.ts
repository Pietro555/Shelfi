/** Okładki z Cover Art Archive są pobierane w tym rozmiarze (`front-500`) – większe pochodzą od użytkownika. */
const DOWNLOADED_MAX_SIDE = 500;
/** Tyle znaków base64 wystarcza na nagłówek JPEG razem z danymi EXIF (do 64 KB). */
const HEADER_CHARS = 120_000;

/** Początek nazwy pliku ze zdjęciem użytkownika (`saveCoverFromDevice`). */
export const OWN_COVER_PREFIX = 'own-';

/**
 * Czy okładka płyty z MusicBrainz to zdjęcie użytkownika, którego nie da się pobrać ponownie. Nowe pliki mówi o tym
 * nazwa, starsze rozpoznajemy po rozmiarze obrazu. W razie wątpliwości `true` – lepiej większa kopia niż strata zdjęcia.
 */
export function isOwnCover(path: string, base64: string): boolean {
  if (path.split('/').pop()?.startsWith(OWN_COVER_PREFIX)) return true;
  const size = jpegSize(base64.slice(0, HEADER_CHARS));
  return !size || Math.max(size.width, size.height) > DOWNLOADED_MAX_SIDE;
}

/** Wymiary z nagłówka JPEG albo `null`, gdy to nie JPEG. */
export function jpegSize(base64: string): { width: number; height: number } | null {
  let data: string;
  try {
    data = atob(base64.slice(0, base64.length - (base64.length % 4)));
  } catch {
    return null;
  }
  const byte = (i: number) => data.charCodeAt(i);
  const word = (i: number) => byte(i) * 256 + byte(i + 1);
  if (data.length < 4 || word(0) !== 0xffd8) return null;
  let i = 2;
  while (i + 9 < data.length && byte(i) === 0xff) {
    const marker = byte(i + 1);
    if (marker === 0xff) {
      i++;
      continue;
    }
    // Znaczniki początku ramki (SOF0–SOF15) poza tablicami DHT, JPG i DAC.
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: word(i + 5), width: word(i + 7) };
    }
    i += 2 + word(i + 2);
  }
  return null;
}
