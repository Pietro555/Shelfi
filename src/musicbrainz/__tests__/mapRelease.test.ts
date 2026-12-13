import full from '../__fixtures__/release-full.json';
import minimal from '../__fixtures__/release-minimal.json';
import { mapRelease } from '../mapRelease';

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
    { discNo: 1, position: 1, title: 'In the Flesh?', lengthMs: 199000 },
    { discNo: 1, position: 2, title: 'The Thin Ice', lengthMs: null },
    { discNo: 2, position: 1, title: 'Hey You', lengthMs: 280000 },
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
