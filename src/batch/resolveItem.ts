import { barcodeOutcome } from '@/add/barcodeOutcome';
import { NetworkError, sortCandidates } from '@/musicbrainz/client';
import type { ReleaseCandidate } from '@/musicbrainz/types';

import type { BatchItem, BatchState, BatchStore } from './batchStore';

export interface ResolveDeps {
  findOnShelf: (barcode: string) => { id: string; title: string; artistCredit: string } | null;
  search: (query: { barcode: string }) => Promise<ReleaseCandidate[]>;
  /** Przerwa przed kolejną rundą po przeciążeniu MusicBrainz (w testach bez czekania). */
  wait?: (ms: number) => Promise<void>;
}

/** Przeciążony MusicBrainz (503/429) zwykle odpuszcza po kilkudziesięciu sekundach – tyle dodatkowych rund. */
const BUSY_ROUNDS = 2;
const BUSY_ROUND_DELAY_MS = 30000;

/** Co z kodem: już na półce (offline), jedno wydanie, kilka do wyboru, nic albo błąd. Nie rzuca wyjątków. */
export async function resolveBarcode(barcode: string, deps: ResolveDeps): Promise<BatchState> {
  return (await resolveOnce(barcode, deps)).state;
}

async function resolveOnce(barcode: string, deps: ResolveDeps): Promise<{ state: BatchState; busy: boolean }> {
  const state = async (): Promise<BatchState> => {
    const onShelf = deps.findOnShelf(barcode);
    if (onShelf) {
      return { status: 'onShelf', albumId: onShelf.id, title: onShelf.title, artistCredit: onShelf.artistCredit };
    }
    const results = sortCandidates(await deps.search({ barcode }));
    const outcome = barcodeOutcome(results);
    if (outcome.kind === 'single') return { status: 'found', candidate: results[0] };
    if (outcome.kind === 'many') return { status: 'many', candidates: results };
    return { status: 'none' };
  };
  try {
    return { state: await state(), busy: false };
  } catch (e) {
    return {
      state: { status: 'error', error: e instanceof Error ? e.message : String(e) },
      busy: e instanceof NetworkError && e.busy,
    };
  }
}

/**
 * Wyszukuje kod pozycji i zapisuje wynik (pozycja usunięta w międzyczasie – wynik pominięty). Przy przeciążonym
 * MusicBrainz pozycja zostaje w „szukam” i po przerwie szuka sama jeszcze `BUSY_ROUNDS` razy.
 */
export async function searchItem(store: BatchStore, item: BatchItem, deps: ResolveDeps): Promise<void> {
  if (item.status !== 'searching') store.set(item.id, { status: 'searching' });
  const wait = deps.wait ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  for (let round = 0; ; round++) {
    const { state, busy } = await resolveOnce(item.barcode, deps);
    if (!busy || round >= BUSY_ROUNDS) {
      store.set(item.id, state);
      return;
    }
    await wait(BUSY_ROUND_DELAY_MS);
    const current = store.getSnapshot().find((i) => i.id === item.id);
    if (current?.status !== 'searching') return; // usunięta albo zmieniona ręcznie
  }
}

/** Po starcie aplikacji: dokańcza wyszukiwania przerwane jej zamknięciem. */
export async function resumeSearches(store: BatchStore, deps: ResolveDeps): Promise<void> {
  const interrupted = store.getSnapshot().filter((i) => i.status === 'searching');
  await Promise.all(interrupted.map((item) => searchItem(store, item, deps)));
}
