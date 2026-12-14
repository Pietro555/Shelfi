/** Najczęstsze kraje wydań w MusicBrainz (kody ISO 3166 i specjalne MB) po polsku; reszta pokazywana jako kod. */
const COUNTRIES: Record<string, string> = {
  XE: 'Europa',
  XW: 'Cały świat',
  XU: 'Nieznany kraj',
  PL: 'Polska',
  GB: 'Wielka Brytania',
  US: 'USA',
  DE: 'Niemcy',
  FR: 'Francja',
  IT: 'Włochy',
  ES: 'Hiszpania',
  PT: 'Portugalia',
  NL: 'Holandia',
  BE: 'Belgia',
  AT: 'Austria',
  CH: 'Szwajcaria',
  SE: 'Szwecja',
  NO: 'Norwegia',
  DK: 'Dania',
  FI: 'Finlandia',
  IE: 'Irlandia',
  IS: 'Islandia',
  CZ: 'Czechy',
  SK: 'Słowacja',
  HU: 'Węgry',
  RO: 'Rumunia',
  BG: 'Bułgaria',
  GR: 'Grecja',
  HR: 'Chorwacja',
  RS: 'Serbia',
  SI: 'Słowenia',
  LT: 'Litwa',
  LV: 'Łotwa',
  EE: 'Estonia',
  UA: 'Ukraina',
  BY: 'Białoruś',
  RU: 'Rosja',
  SU: 'ZSRR',
  CS: 'Czechosłowacja',
  YU: 'Jugosławia',
  XG: 'NRD',
  TR: 'Turcja',
  IL: 'Izrael',
  CA: 'Kanada',
  MX: 'Meksyk',
  BR: 'Brazylia',
  AR: 'Argentyna',
  CL: 'Chile',
  CO: 'Kolumbia',
  JP: 'Japonia',
  KR: 'Korea Płd.',
  CN: 'Chiny',
  TW: 'Tajwan',
  HK: 'Hongkong',
  IN: 'Indie',
  ID: 'Indonezja',
  MY: 'Malezja',
  TH: 'Tajlandia',
  PH: 'Filipiny',
  SG: 'Singapur',
  AU: 'Australia',
  NZ: 'Nowa Zelandia',
  ZA: 'RPA',
};

/** Kraj wydania do wyświetlenia: nazwa dla znanego kodu MB, inny tekst bez zmian; pusty → null. */
export function countryName(country: string | null | undefined): string | null {
  const value = country?.trim();
  if (!value) return null;
  return COUNTRIES[value.toUpperCase()] ?? value;
}

/** Odwrotność `countryName` dla formularza: kod MB z nazwy (np. „Polska” → „PL”), inny tekst bez zmian. */
export function countryCode(text: string): string {
  const value = text.trim();
  const key = value.toLocaleLowerCase('pl');
  const entry = Object.entries(COUNTRIES).find(([, name]) => name.toLocaleLowerCase('pl') === key);
  return entry ? entry[0] : value;
}

/**
 * Łączny czas płyty: m:ss (albo g:mm:ss), gdy wszystkie utwory mają długość; gdy części brakuje –
 * „ok. N min” z sumy znanych; bez żadnej długości – null.
 */
export function totalDuration(tracks: { lengthMs: number | null }[]): string | null {
  const known = tracks.filter((t) => t.lengthMs != null);
  if (known.length === 0) return null;
  const ms = known.reduce((sum, t) => sum + t.lengthMs!, 0);
  if (known.length < tracks.length) return `ok. ${Math.round(ms / 60000)} min`;
  const total = Math.round(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** „Nr kat. PCS 7088 · Wielka Brytania” – linia danych wydania; pusta, gdy nic nie wiadomo. */
export function releaseInfoLine(a: { catalogNumber: string | null; country: string | null }): string {
  const catalog = a.catalogNumber?.trim();
  return [catalog ? `Nr kat. ${catalog}` : null, countryName(a.country)].filter(Boolean).join(' · ');
}
