import { barcodeOutcome } from '@/add/barcodeOutcome';
import { sortCandidates } from '@/musicbrainz/client';
import type { ReleaseCandidate } from '@/musicbrainz/types';

import type { BatchItem, BatchState, BatchStore } from './batchStore';

export interface ResolveDeps {
  findOnShelf: (barcode: string) => { id: string; title: string; artistCredit: string } | null;
  search: (query: { barcode: string }) => Promise<ReleaseCandidate[]>;
}

/** Co z kodem: już na półce (offline), jedno wydanie, kilka do wyboru, nic albo błąd. Nie rzuca wyjątków. */
export async function resolveBarcode(barcode: string, deps: ResolveDeps): Promise<BatchState> {
  try {
    const onShelf = deps.findOnShelf(barcode);
    if (onShelf) {
      return { status: 'onShelf', albumId: onShelf.id, title: onShelf.title, artistCredit: onShelf.artistCredit };
    }
    const results = sortCandidates(await deps.search({ barcode }));
    const outcome = barcodeOutcome(results);
    if (outcome.kind === 'single') return { status: 'found', candidate: results[0] };
    if (outcome.kind === 'many') return { status: 'many', candidates: results };
    return { status: 'none' };
  } catch (e) {
    return { status: 'error', error: e instanceof Error ? e.message : String(e) };
  }
}

/** Wyszukuje kod pozycji i zapisuje wynik (pozycja usunięta w międzyczasie – wynik pominięty). */
export async function searchItem(store: BatchStore, item: BatchItem, deps: ResolveDeps): Promise<void> {
  if (item.status !== 'searching') store.set(item.id, { status: 'searching' });
  store.set(item.id, await resolveBarcode(item.barcode, deps));
}
