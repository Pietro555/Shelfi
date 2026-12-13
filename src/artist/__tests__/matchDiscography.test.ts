import { buildArtistRows, filterRows } from '../matchDiscography';
import type { DiscographyEntry } from '../discography';
import type { OwnedAlbum } from '../artistShelf';

const owned = (id: string, title: string, releaseGroupMbid: string | null, year: number | null = null): OwnedAlbum => ({
  id,
  title,
  year,
  coverPath: `file:///${id}.jpg`,
  releaseGroupMbid,
});
const entry = (id: string, title: string, year: number | null, studio = true): DiscographyEntry => ({
  id,
  title,
  year,
  studio,
});

const discography = [
  entry('rg-ht', 'Hybrid Theory', 2000),
  entry('rg-live', 'Live in Texas', 2003, false),
  entry('rg-met', 'Meteora', 2003),
  entry('rg-mtm', 'Minutes to Midnight', 2007),
];

test('bez dyskografii (offline): tylko posiadane, po roku', () => {
  const result = buildArtistRows(
    [owned('2', 'Meteora', 'rg-met', 2003), owned('1', 'Hybrid Theory', null, 2000)],
    null,
    {
      includeOther: false,
    },
  );
  expect(result.rows.map((r) => [r.title, r.ownedId])).toEqual([
    ['Hybrid Theory', '1'],
    ['Meteora', '2'],
  ]);
  expect(result.totalCount).toBeNull();
});

test('dopasowanie po grupie wydań, a ręcznych po tytule; studyjne domyślnie', () => {
  const result = buildArtistRows(
    [
      owned('a', 'Meteora (Deluxe)', 'rg-met', 2013),
      owned('b', 'hybrid  THEORY', null),
      owned('c', 'Meteora', 'rg-met'),
    ],
    discography,
    { includeOther: false },
  );
  expect(result.rows.map((r) => [r.title, r.year, r.ownedId])).toEqual([
    ['Hybrid Theory', 2000, 'b'],
    ['Meteora', 2003, 'a'],
    ['Minutes to Midnight', 2007, null],
  ]);
  expect(result.rows[0].coverUri).toBe('file:///b.jpg');
  expect(result.rows[2].coverUri).toBe('https://coverartarchive.org/release-group/rg-mtm/front-250');
  expect([result.ownedCount, result.totalCount]).toEqual([2, 3]);
});

test('przełącznik dokłada pozostałe typy; posiadane spoza widocznej dyskografii też są na liście', () => {
  const ownLive = [owned('l', 'Live in Texas', 'rg-live', 2003), owned('x', 'Bootleg z garażu', null, 1999)];
  const studio = buildArtistRows(ownLive, discography, { includeOther: false });
  expect(studio.rows.map((r) => r.title)).toEqual([
    'Bootleg z garażu',
    'Hybrid Theory',
    'Live in Texas',
    'Meteora',
    'Minutes to Midnight',
  ]);
  expect([studio.ownedCount, studio.totalCount]).toEqual([0, 3]);

  const all = buildArtistRows(ownLive, discography, { includeOther: true });
  expect(all.rows.map((r) => r.title)).toEqual([
    'Bootleg z garażu',
    'Hybrid Theory',
    'Live in Texas',
    'Meteora',
    'Minutes to Midnight',
  ]);
  expect([all.ownedCount, all.totalCount]).toEqual([1, 4]);
});

test('filtr Mam / Brakuje', () => {
  const { rows } = buildArtistRows([owned('a', 'Meteora', 'rg-met')], discography, { includeOther: false });
  expect(filterRows(rows, 'OWNED').map((r) => r.title)).toEqual(['Meteora']);
  expect(filterRows(rows, 'MISSING').map((r) => r.title)).toEqual(['Hybrid Theory', 'Minutes to Midnight']);
  expect(filterRows(rows, 'ALL')).toHaveLength(3);
});
