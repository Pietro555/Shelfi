import { fetchDiscography } from '../discography';

const rg = (id: string, title: string, date: string, primary = 'Album', secondary: string[] = []) => ({
  id,
  title,
  'first-release-date': date,
  'primary-type': primary,
  'secondary-types': secondary,
});

test('mapuje grupy wydań, oznacza studyjne i sortuje po roku, potem tytule', async () => {
  const browse = jest.fn(async () => ({
    'release-group-count': 4,
    'release-groups': [
      rg('c', 'Live at Wembley', '1995-05-01', 'Album', ['Live']),
      rg('b', 'Meteora', '2003-03-25'),
      rg('a', 'Hybrid Theory', '2000-10-24'),
      rg('e', 'Bez daty', ''),
      rg('d', 'In the End', '2001', 'EP'),
    ],
  }));
  const result = await fetchDiscography(browse, 'mbid');
  expect(browse).toHaveBeenCalledWith('mbid', 0);
  expect(result).toEqual([
    { id: 'c', title: 'Live at Wembley', year: 1995, studio: false },
    { id: 'a', title: 'Hybrid Theory', year: 2000, studio: true },
    { id: 'd', title: 'In the End', year: 2001, studio: false },
    { id: 'b', title: 'Meteora', year: 2003, studio: true },
    { id: 'e', title: 'Bez daty', year: null, studio: true },
  ]);
});

test('pobiera kolejne strony, dopóki są wyniki (maks. 5 stron)', async () => {
  const page = (n: number) => Array.from({ length: 100 }, (_, i) => rg(`${n}-${i}`, `T${n}-${i}`, '2000'));
  const browse = jest.fn(async (_mbid: string, offset: number) => ({
    'release-group-count': 250,
    'release-groups': offset === 200 ? page(offset).slice(0, 50) : page(offset),
  }));
  const result = await fetchDiscography(browse, 'm');
  expect(browse.mock.calls.map((c) => c[1])).toEqual([0, 100, 200]);
  expect(result).toHaveLength(250);

  const endless = jest.fn(async (_m: string, offset: number) => ({
    'release-group-count': 10000,
    'release-groups': page(offset),
  }));
  await fetchDiscography(endless, 'm');
  expect(endless).toHaveBeenCalledTimes(5);
});

test('pusta albo dziwna odpowiedź = pusta dyskografia', async () => {
  expect(await fetchDiscography(async () => ({}), 'm')).toEqual([]);
  expect(await fetchDiscography(async () => null, 'm')).toEqual([]);
});
