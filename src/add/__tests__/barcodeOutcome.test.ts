import type { ReleaseCandidate } from '@/musicbrainz/types';

import { barcodeOutcome } from '../barcodeOutcome';

function candidate(mbid: string): ReleaseCandidate {
  return {
    mbid,
    releaseGroupMbid: null,
    title: 'T',
    artistCredit: 'A',
    year: null,
    country: null,
    label: null,
    barcode: null,
    formats: ['CD'],
    trackCount: 1,
    thumbnailUrl: '',
  };
}

test('brak wyników → none', () => {
  expect(barcodeOutcome([])).toEqual({ kind: 'none' });
});

test('jeden wynik → single z mbid', () => {
  expect(barcodeOutcome([candidate('r1')])).toEqual({ kind: 'single', mbid: 'r1' });
});

test('kilka wyników → many (użytkownik wybiera)', () => {
  expect(barcodeOutcome([candidate('r1'), candidate('r2')])).toEqual({ kind: 'many' });
});
