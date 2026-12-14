export type PriceShopId = 'empik' | 'winylownia' | 'discogs';

export interface PriceLink {
  id: PriceShopId;
  label: string;
  url: string;
}

const DISCOGS_FORMAT: Record<string, string> = { CD: 'CD', VINYL: 'Vinyl' };
/** Słowo dopisywane do wyszukiwania w Empiku, żeby trafić w nośnik (np. „Ed Sheeran ÷ winyl”). */
const EMPIK_FORMAT_WORD: Record<string, string> = { CD: 'CD', VINYL: 'winyl' };

/**
 * Linki „Sprawdź cenę”: wyszukiwanie płyty w sklepach (bez API i kluczy).
 * Sklepy szukają po „artysta tytuł”, Empik z dopiskiem „CD”/„winyl”; Discogs po kodzie kreskowym, jeśli jest (dokładne wydanie).
 * Winylownia sprzedaje tylko winyle, więc pojawia się tylko dla nich.
 */
export function priceLinks(album: {
  title: string;
  artistCredit: string;
  barcode: string | null;
  format: string;
}): PriceLink[] {
  const q = encodeURIComponent(`${album.artistCredit} ${album.title}`.trim());
  const barcode = album.barcode?.trim();
  const discogsFormat = DISCOGS_FORMAT[album.format];
  const discogs = barcode
    ? `https://www.discogs.com/search/?q=${encodeURIComponent(barcode)}&type=release`
    : `https://www.discogs.com/search/?q=${q}&type=release${discogsFormat ? `&format=${discogsFormat}` : ''}`;

  const empikWord = EMPIK_FORMAT_WORD[album.format];
  const empikQ = empikWord ? `${q}${encodeURIComponent(` ${empikWord}`)}` : q;

  const links: PriceLink[] = [
    { id: 'empik', label: 'Empik', url: `https://www.empik.com/szukaj/produkt?q=${empikQ}` },
  ];
  if (album.format === 'VINYL') {
    links.push({ id: 'winylownia', label: 'Winylownia', url: `https://winylownia.pl/search.php?text=${q}` });
  }
  links.push({ id: 'discogs', label: 'Discogs', url: discogs });
  return links;
}
