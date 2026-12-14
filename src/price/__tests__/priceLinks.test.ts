import { priceLinks } from '../priceLinks';

const cd = { title: 'Abbey Road', artistCredit: 'The Beatles', barcode: null, format: 'CD' };

test('CD bez kodu: Empik i Discogs (filtr CD) po „artysta tytuł”, bez Winylowni', () => {
  expect(priceLinks(cd)).toEqual([
    { id: 'empik', label: 'Empik', url: 'https://www.empik.com/szukaj/produkt?q=The%20Beatles%20Abbey%20Road%20CD' },
    {
      id: 'discogs',
      label: 'Discogs',
      url: 'https://www.discogs.com/search/?q=The%20Beatles%20Abbey%20Road&type=release&format=CD',
    },
  ]);
});

test('winyl: dochodzi Winylownia, Discogs z filtrem Vinyl', () => {
  const links = priceLinks({ ...cd, format: 'VINYL' });
  expect(links.map((l) => l.id)).toEqual(['empik', 'winylownia', 'discogs']);
  expect(links[0].url).toBe('https://www.empik.com/szukaj/produkt?q=The%20Beatles%20Abbey%20Road%20winyl');
  expect(links[1].url).toBe('https://winylownia.pl/search.php?text=The%20Beatles%20Abbey%20Road');
  expect(links[2].url).toBe(
    'https://www.discogs.com/search/?q=The%20Beatles%20Abbey%20Road&type=release&format=Vinyl',
  );
});

test('z kodem kreskowym Discogs szuka po kodzie (dokładne wydanie), sklepy nadal po tekście', () => {
  const links = priceLinks({ ...cd, barcode: '0094638246824' });
  expect(links[0].url).toBe('https://www.empik.com/szukaj/produkt?q=The%20Beatles%20Abbey%20Road%20CD');
  expect(links[1].url).toBe('https://www.discogs.com/search/?q=0094638246824&type=release');
});

test('inny format: bez filtra formatu i bez Winylowni', () => {
  const links = priceLinks({ ...cd, format: 'OTHER' });
  expect(links.map((l) => l.id)).toEqual(['empik', 'discogs']);
  expect(links[0].url).toBe('https://www.empik.com/szukaj/produkt?q=The%20Beatles%20Abbey%20Road');
  expect(links[1].url).toBe('https://www.discogs.com/search/?q=The%20Beatles%20Abbey%20Road&type=release');
});

test('znaki specjalne są kodowane, pusty kod traktowany jak brak', () => {
  const links = priceLinks({ ...cd, title: 'AC/DC & Co?', artistCredit: 'X', barcode: '  ' });
  expect(links[0].url).toBe('https://www.empik.com/szukaj/produkt?q=X%20AC%2FDC%20%26%20Co%3F%20CD');
  expect(links[1].url).toContain('q=X%20AC%2FDC%20%26%20Co%3F&type=release&format=CD');
});
