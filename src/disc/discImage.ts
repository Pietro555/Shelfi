const CAA = 'https://coverartarchive.org';

interface CaaImage {
  types?: string[];
  image?: string;
  thumbnails?: Record<string, string | undefined>;
}

/**
 * Adres zdjęcia płyty (Cover Art Archive, obraz typu „Medium”) dla wydania albo `null`.
 * Brak obrazów (404), brak zdjęcia płyty i błąd sieci dają `null` – nigdy nie rzuca.
 */
export async function findDiscImageUrl(
  mbid: string,
  fetchJson: (url: string) => Promise<unknown | null>,
): Promise<string | null> {
  try {
    const json = (await fetchJson(`${CAA}/release/${mbid}`)) as { images?: CaaImage[] } | null;
    const medium = json?.images?.find((img) => img.types?.includes('Medium'));
    if (!medium) return null;
    return medium.thumbnails?.['500'] ?? medium.thumbnails?.large ?? medium.image ?? null;
  } catch {
    return null;
  }
}
