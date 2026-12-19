import albumUpc from '../__fixtures__/album-upc.json';
import searchAlbum from '../__fixtures__/search-album.json';
import { barcodeCandidates, findDeezerAlbum } from '../deezer';

const NOT_FOUND = { error: { type: 'DataException', message: 'no data', code: 800 } };

function fakeGet(routes: Record<string, unknown>) {
  const calls: string[] = [];
  const get = async (url: string) => {
    calls.push(url);
    const key = Object.keys(routes).find((k) => url.includes(k));
    return key ? routes[key] : NOT_FOUND;
  };
  return { get, calls };
}

test('warianty kodu: UPC-12 ↔ EAN-13 z wiodącym zerem, tylko cyfry', () => {
  expect(barcodeCandidates('724384960650')).toEqual(['724384960650', '0724384960650']);
  expect(barcodeCandidates('0724384960650')).toEqual(['0724384960650', '724384960650']);
  expect(barcodeCandidates('5 099902 987620')).toEqual(['5099902987620']);
  expect(barcodeCandidates('')).toEqual([]);
  expect(barcodeCandidates(null)).toEqual([]);
});

test('album po kodzie kreskowym: utwory z fragmentami, pusty fragment = brak', async () => {
  const { get, calls } = fakeGet({ '/album/upc:724384960650': albumUpc });
  const album = await findDeezerAlbum({ barcode: '0724384960650', artist: 'Daft Punk', title: 'Discovery' }, get);
  expect(calls).toEqual([
    'https://api.deezer.com/album/upc:0724384960650',
    'https://api.deezer.com/album/upc:724384960650',
  ]);
  expect(album?.id).toBe(302127);
  expect(album?.tracks.map((t) => [t.title, t.preview !== null])).toEqual([
    ['One More Time', true],
    ['Aerodynamic', true],
    ['Digital Love', false],
  ]);
});

test('bez trafienia po kodzie: wyszukiwanie po artyście i tytule, wybór pasującego wyniku', async () => {
  const { get, calls } = fakeGet({ '/search/album': searchAlbum, '/album/302127': albumUpc });
  const album = await findDeezerAlbum({ barcode: null, artist: 'Daft Punk', title: 'Discovery' }, get);
  expect(album?.id).toBe(302127);
  expect(decodeURIComponent(calls[0])).toBe(
    'https://api.deezer.com/search/album?q=artist:"Daft Punk" album:"Discovery"&limit=10',
  );
});

test('wyszukiwanie bez pasującego artysty i tytułu – brak albumu', async () => {
  const { get } = fakeGet({ '/search/album': { data: [{ id: 1, title: 'Inny', artist: { name: 'Ktoś' } }] } });
  expect(await findDeezerAlbum({ barcode: null, artist: 'Daft Punk', title: 'Discovery' }, get)).toBeNull();
});

test('album z większą liczbą utworów niż w odpowiedzi – dociąga pełną listę', async () => {
  const short = { ...albumUpc, nb_tracks: 4, tracks: { data: albumUpc.tracks.data.slice(0, 1) } };
  const full = {
    data: [...albumUpc.tracks.data, { ...albumUpc.tracks.data[0], title: 'Bonus', title_short: 'Bonus' }],
  };
  const { get } = fakeGet({ '/album/302127/tracks': full, '/album/upc:724384960650': short });
  const album = await findDeezerAlbum({ barcode: '724384960650', artist: 'Daft Punk', title: 'Discovery' }, get);
  expect(album?.tracks).toHaveLength(4);
});
