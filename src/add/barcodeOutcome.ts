import type { ReleaseCandidate } from '@/musicbrainz/types';

export type BarcodeOutcome = { kind: 'none' } | { kind: 'single'; mbid: string } | { kind: 'many' };

/** Co zrobić z wynikami wyszukiwania po kodzie: nic, prosto do podglądu jedynego wydania albo lista wyboru. */
export function barcodeOutcome(results: ReleaseCandidate[]): BarcodeOutcome {
  if (results.length === 0) {
    return { kind: 'none' };
  }
  if (results.length === 1) {
    return { kind: 'single', mbid: results[0].mbid };
  }
  return { kind: 'many' };
}
