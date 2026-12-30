import full from '../__fixtures__/release-full.json';
import minimal from '../__fixtures__/release-minimal.json';
import { mapCandidate, mapRelease } from '../mapRelease';

test('mapRelease (pełny): utwory z discNo, czasy, artyści, grupa, wytwórnia, kod', () => {
  const album = mapRelease(full);
  expect(album).toMatchObject({
    mbid: 'cd000000-0000-0000-0000-000000000002',
    releaseGroupMbid: 'rg-the-wall',
    source: 'MUSICBRAINZ',
    title: 'The Wall',
    year: 1979,
    label: 'Harvest',
    barcode: '5099902894225',
    format: 'CD',
  });
  expect(album.artists).toEqual([
    {
      artist: {
        mbid: '83d91898-7763-47d7-b03b-b92132375c47',
        name: 'Pink Floyd',
        sortName: 'Pink Floyd',
        type: 'Group',
        country: 'GB',
      },
      joinPhrase: null,
    },
  ]);
  expect(album.tracks).toEqual([
    { discNo: 1, position: 1, title: 'In the Flesh?', lengthMs: 199000, artistCredit: '' },
    { discNo: 1, position: 2, title: 'The Thin Ice', lengthMs: null, artistCredit: '' },
    { discNo: 2, position: 1, title: 'Hey You', lengthMs: 280000, artistCredit: '' },
  ]);
});

test('mapRelease (minimalny) daje nulle i pustą listę bez wyjątku', () => {
  const album = mapRelease(minimal);
  expect(album).toMatchObject({
    title: 'Untitled',
    year: null,
    label: null,
    releaseGroupMbid: null,
    barcode: null,
    tracks: [],
  });
  expect(album.artists[0].artist.name).toBe('Unknown');
});

test('mapRelease rozpoznaje winyl', () => {
  const vinyl = { ...full, media: [{ ...full.media[0], format: '12" Vinyl' }] };
  expect(mapRelease(vinyl).format).toBe('VINYL');
});

test('mapRelease podpowiada kolor winylu z opisu wydania, ale nie dla CD', () => {
  const vinyl = { ...full, disambiguation: 'red vinyl', media: [{ ...full.media[0], format: '12" Vinyl' }] };
  expect(mapRelease(vinyl).discColor).toBe('red');
  expect(mapRelease({ ...full, disambiguation: 'red vinyl' }).discColor).toBeNull();
});

const medium = (format: string | null, numbers: string[], position = 1) => ({
  position,
  format,
  tracks: numbers.map((n, i) => ({ position: i + 1, number: n, title: `T${n}`, length: null })),
});

test('mapRelease: format Inne dla wydań, które nie są CD ani winylem', () => {
  expect(mapRelease({ ...full, media: [medium('Digital Media', ['1'])] }).format).toBe('OTHER');
  expect(mapRelease({ ...full, media: [medium('Cassette', ['A1'])] }).format).toBe('OTHER');
  expect(mapRelease({ ...full, media: [medium(null, ['1'])] }).format).toBe('OTHER');
  expect(mapRelease({ ...full, media: [] }).format).toBe('OTHER');
});

test('mapRelease: odmiany CD (SACD, Enhanced CD, CD-R) i CD+DVD to CD', () => {
  for (const f of ['SACD', 'Hybrid SACD', 'Enhanced CD', 'SHM-CD', 'Blu-spec CD', 'HDCD', 'CD-R', 'Copy Control CD']) {
    expect(mapRelease({ ...full, media: [medium(f, ['1'])] }).format).toBe('CD');
  }
  expect(mapRelease({ ...full, media: [medium('CD', ['1']), medium('DVD-Video', ['1'], 2)] }).format).toBe('CD');
});

test('mapRelease: strony winyla z numerów utworów MB', () => {
  const album = mapRelease({
    ...full,
    media: [medium('12" Vinyl', ['A1', 'A2', 'B']), medium('12" Vinyl', ['C1', 'D1'], 2)],
  });
  expect(album.tracks.map((t) => [t.discNo, t.side])).toEqual([
    [1, 'A'],
    [1, 'A'],
    [1, 'B'],
    [2, 'C'],
    [2, 'D'],
  ]);
});

test('mapRelease: bez strony dla CD i dla winyla z numerami bez liter', () => {
  expect(mapRelease(full).tracks.every((t) => t.side === undefined)).toBe(true);
  const vinyl = mapRelease({ ...full, media: [medium('12" Vinyl', ['1', '2'])] });
  expect(vinyl.tracks.every((t) => t.side === undefined)).toBe(true);
});

test('mapRelease: obroty szacowane – 7" → 45, opis „45 RPM” → 45, inny winyl → 33', () => {
  const v = (format: string, disambiguation = '') =>
    mapRelease({ ...full, disambiguation, media: [medium(format, ['A1'])] });
  expect(v('7" Vinyl')).toMatchObject({ speed: 45, speedGuessed: true });
  expect(v('12" Vinyl', '45 RPM, red vinyl')).toMatchObject({ speed: 45, speedGuessed: true });
  expect(v('12" Vinyl', '2LP 45rpm')).toMatchObject({ speed: 45 });
  expect(v('10" Vinyl', '78 RPM')).toMatchObject({ speed: 78 });
  expect(v('12" Vinyl')).toMatchObject({ speed: 33, speedGuessed: true });
  expect(v('Vinyl')).toMatchObject({ speed: 33 });
});

test('mapRelease: obroty tylko dla winyla', () => {
  expect(mapRelease(full)).toMatchObject({ speed: null, speedGuessed: false });
});

test('mapRelease: numer katalogowy i kraj wydania; brak w MB → pusty tekst (sprawdzone)', () => {
  expect(mapRelease(full)).toMatchObject({ catalogNumber: 'SHDW 411', country: 'GB' });
  expect(mapRelease(minimal)).toMatchObject({ catalogNumber: '', country: '' });
});

test('mapRelease: pierwszy niepusty numer katalogowy, „[none]” to brak numeru', () => {
  const release = (labelInfo: unknown[]) => mapRelease({ id: 'r', 'label-info': labelInfo });
  expect(release([{ 'catalog-number': '[none]' }, { 'catalog-number': ' 123-4 ' }]).catalogNumber).toBe('123-4');
  expect(release([{ 'catalog-number': '[none]' }]).catalogNumber).toBe('');
});

test('mapCandidate: numer katalogowy wydania na liście', () => {
  expect(mapCandidate({ id: 'r', 'label-info': [{ 'catalog-number': 'PCS 7088' }] }).catalogNumber).toBe('PCS 7088');
  expect(mapCandidate({ id: 'r' }).catalogNumber).toBeNull();
});

describe('wykonawca utworu', () => {
  const credit = (id: string, name: string, joinphrase = '') => ({ name, joinphrase, artist: { id, name } });
  const tracksOf = (albumCredit: object[], ...trackCredits: (object[] | undefined)[]) =>
    mapRelease({
      id: 'r',
      'artist-credit': albumCredit,
      media: [{ position: 1, tracks: trackCredits.map((c, i) => ({ position: i + 1, title: 'T', 'artist-credit': c })) }],
    }).tracks.map((t) => t.artistCredit);

  test('składanka: wykonawca każdego utworu, z łącznikami', () => {
    expect(
      tracksOf(
        [credit('va', 'Various Artists')],
        [credit('k', 'Kult')],
        [credit('q', 'Queen', ' & '), credit('b', 'David Bowie')],
      ),
    ).toEqual(['Kult', 'Queen & David Bowie']);
  });

  test('ten sam artysta co na płycie (też inaczej podpisany) albo brak danych: pusty tekst', () => {
    expect(tracksOf([credit('k', 'Kult')], [{ ...credit('k', 'Kult'), name: 'KULT' }], undefined)).toEqual(['', '']);
  });

  test('gość na zwykłej płycie', () => {
    expect(tracksOf([credit('q', 'Queen')], [credit('q', 'Queen', ' & '), credit('b', 'David Bowie')])).toEqual([
      'Queen & David Bowie',
    ]);
  });
});
