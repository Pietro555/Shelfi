const CAA = 'https://coverartarchive.org';

interface CaaImage {
  types?: string[];
  image?: string;
  thumbnails?: Record<string, string | undefined>;
}

/**
 * Adres zdjęcia płyty (Cover Art Archive, obraz typu „Medium”) dla wydania albo `null`, gdy wydanie nie ma
 * obrazów (`fetchJson` → null przy 404) albo nie ma zdjęcia płyty. Błąd sieci/HTTP przechodzi dalej.
 */
export async function findDiscImageUrl(
  mbid: string,
  fetchJson: (url: string) => Promise<unknown | null>,
): Promise<string | null> {
  const json = (await fetchJson(`${CAA}/release/${mbid}`)) as { images?: CaaImage[] } | null;
  const medium = json?.images?.find((img) => img.types?.includes('Medium'));
  const url = medium ? (medium.thumbnails?.['500'] ?? medium.thumbnails?.large ?? medium.image ?? null) : null;
  // CAA bywa, że podaje adresy http; wydany APK blokuje ruch nieszyfrowany.
  return url ? url.replace(/^http:\/\//, 'https://') : null;
}
