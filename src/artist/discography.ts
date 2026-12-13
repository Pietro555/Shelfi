/** Pozycja dyskografii artysty: grupa wydań MusicBrainz (album jako dzieło, wszystkie jego wydania). */
export interface DiscographyEntry {
  id: string;
  title: string;
  year: number | null;
  /** Album studyjny: typ „Album” bez typów dodatkowych (koncertowy, kompilacja itd.). */
  studio: boolean;
}

/** Strona grup wydań artysty (surowy JSON z `/ws/2/release-group?artist=…`). */
export type BrowseReleaseGroups = (artistMbid: string, offset: number) => Promise<unknown>;

const PAGE_SIZE = 100;
const MAX_PAGES = 5;

interface MbReleaseGroup {
  id?: string;
  title?: string;
  'first-release-date'?: string;
  'primary-type'?: string | null;
  'secondary-types'?: string[];
}

const collator = new Intl.Collator('pl', { sensitivity: 'base' });

/** Rok rosnąco (bez roku na końcu), potem tytuł. */
export function compareByYearTitle(
  a: { year: number | null; title: string },
  b: { year: number | null; title: string },
) {
  return (a.year ?? Infinity) - (b.year ?? Infinity) || collator.compare(a.title, b.title);
}

/** Albumy i EP-ki artysty z MusicBrainz (kolejne strony po 100, maks. 5), posortowane po roku. */
export async function fetchDiscography(browse: BrowseReleaseGroups, artistMbid: string): Promise<DiscographyEntry[]> {
  const entries: DiscographyEntry[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const json = (await browse(artistMbid, page * PAGE_SIZE)) as {
      'release-groups'?: MbReleaseGroup[];
      'release-group-count'?: number;
    } | null;
    const groups = json?.['release-groups'] ?? [];
    for (const g of groups) {
      if (!g.id || !g.title) continue;
      const year = Number.parseInt((g['first-release-date'] ?? '').slice(0, 4), 10);
      entries.push({
        id: g.id,
        title: g.title,
        year: Number.isFinite(year) ? year : null,
        studio: g['primary-type'] === 'Album' && (g['secondary-types'] ?? []).length === 0,
      });
    }
    const total = json?.['release-group-count'] ?? 0;
    if (groups.length < PAGE_SIZE || (page + 1) * PAGE_SIZE >= total) break;
  }
  return entries.sort(compareByYearTitle);
}
