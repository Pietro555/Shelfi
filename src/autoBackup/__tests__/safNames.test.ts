import { folderLabel, safName } from '../safNames';

test('nazwa pliku z adresu SAF', () => {
  expect(
    safName(
      'content://com.android.externalstorage.documents/tree/primary%3ADownload%2FShelfi/document/primary%3ADownload%2FShelfi%2Fshelfi-auto-2026-12-14-1830.json',
    ),
  ).toBe('shelfi-auto-2026-12-14-1830.json');
  expect(safName('file:///data/cache/shelfi-kopia-2026-12-14.json')).toBe('shelfi-kopia-2026-12-14.json');
});

test('czytelna nazwa folderu', () => {
  expect(folderLabel('content://com.android.externalstorage.documents/tree/primary%3ADownload%2FShelfi')).toBe(
    'Download/Shelfi',
  );
  expect(folderLabel('content://com.android.externalstorage.documents/tree/primary%3A')).toBe('Pamięć wewnętrzna');
  expect(folderLabel('content://com.android.externalstorage.documents/tree/1234-5678%3AMuzyka')).toBe('Muzyka');
});

test('zepsute kodowanie nie wywraca', () => {
  expect(safName('content://x/tree/a%E0%A4%A')).toBe('a%E0%A4%A');
});
