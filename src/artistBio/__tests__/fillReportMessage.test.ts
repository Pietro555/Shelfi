import { fillReportMessage } from '../fillReportMessage';

const base = { missing: 0, filled: 0, noImage: 0, failed: 0, lastError: null };

test('nikt nie czeka na zdjęcie', () => {
  expect(fillReportMessage(base)).toBe('Wszyscy artyści z MusicBrainz mają już zdjęcia.');
});

test('podsumowanie bez błędów', () => {
  expect(fillReportMessage({ ...base, missing: 3, filled: 2, noImage: 1 })).toBe(
    'Uzupełnione zdjęcia: 2. Bez zdjęcia w Wikipedii: 1.',
  );
});

test('podsumowanie z przyczyną błędu pobierania', () => {
  expect(fillReportMessage({ ...base, missing: 2, failed: 2, lastError: 'HTTP 403' })).toBe(
    'Uzupełnione zdjęcia: 0. Bez zdjęcia w Wikipedii: 0. Nie udało się pobrać: 2 (HTTP 403).',
  );
});
