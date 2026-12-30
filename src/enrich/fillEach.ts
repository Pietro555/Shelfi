import { NetworkError } from '@/musicbrainz/client';

export interface FillReport {
  /** Pozycje bez obrazu przed uzupełnianiem (po przerwaniu: tylko sprawdzone). */
  missing: number;
  filled: number;
  /** Obrazu nie ma w źródle. */
  noImage: number;
  /** Nie udało się, także po ponowieniach. */
  failed: number;
  /** Ile z `failed` to brak połączenia albo niedziałający serwer (pole tylko, gdy były takie błędy). */
  noConnection?: number;
  lastError: string | null;
}

/** Postęp uzupełniania: `(gotowe, wszystkie)`. */
export type FillProgress = (done: number, total: number) => void;

/** `skipped`: obraz jest już zapisany albo pozycja zniknęła z półki, więc nie było czego uzupełniać. */
export type FillOutcome = 'filled' | 'noImage' | 'skipped';

/** Przerwy przed kolejnymi rundami ponawiania. */
const RETRY_PAUSES_MS = [3_000, 10_000];
/** Tyle błędów sieci pod rząd w rundzie ponawiania znaczy, że serwer nadal nie działa. */
const MAX_FAILED_IN_ROW = 3;
const CANCEL_CHECK_MS = 500;

/** Przerwa, którą „Przerwij” kończy od razu. */
async function pause(ms: number, isCancelled: () => boolean): Promise<void> {
  for (let left = ms; left > 0 && !isCancelled(); left -= CANCEL_CHECK_MS) {
    await new Promise<void>((resolve) => setTimeout(resolve, CANCEL_CHECK_MS));
  }
}

/**
 * Uzupełnia pozycje po kolei. Serwer obrazów bywa niedostępny przez kilka-kilkanaście sekund, więc pozycje z błędem
 * sieci (`NetworkError`) wracają po przejściu całej listy, najwyżej dwa razy. Inne błędy nie są ponawiane.
 */
export async function fillEach<T>(
  items: readonly T[],
  work: (item: T) => Promise<FillOutcome>,
  onProgress?: FillProgress,
  isCancelled: () => boolean = () => false,
): Promise<FillReport> {
  const total = items.length;
  const report: FillReport = { missing: total, filled: 0, noImage: 0, failed: 0, lastError: null };
  let waiting: { item: T; error: NetworkError }[] = [];

  /** Jedna pozycja; `false` = błąd sieci, pozycja czeka na ponowienie. */
  const attempt = async (item: T): Promise<boolean> => {
    try {
      const outcome = await work(item);
      if (outcome !== 'skipped') report[outcome]++;
    } catch (e) {
      if (e instanceof NetworkError) {
        waiting.push({ item, error: e });
        return false;
      }
      report.failed++;
      report.lastError = e instanceof Error ? e.message : String(e);
    }
    return true;
  };

  onProgress?.(0, total);
  for (const [i, item] of items.entries()) {
    if (isCancelled()) {
      report.missing = i;
      break;
    }
    await attempt(item);
    onProgress?.(i + 1, total);
  }

  let serverDown = false;
  for (const ms of RETRY_PAUSES_MS) {
    if (waiting.length === 0 || serverDown || isCancelled()) break;
    onProgress?.(total - waiting.length, total);
    await pause(ms, isCancelled);
    const round = waiting;
    waiting = [];
    let failedInRow = 0;
    for (const [i, entry] of round.entries()) {
      if (serverDown || isCancelled()) {
        waiting.push(...round.slice(i));
        break;
      }
      failedInRow = (await attempt(entry.item)) ? 0 : failedInRow + 1;
      serverDown = failedInRow >= MAX_FAILED_IN_ROW;
      onProgress?.(total - waiting.length - (round.length - i - 1), total);
    }
  }

  if (waiting.length > 0) {
    report.failed += waiting.length;
    report.noConnection = waiting.length;
    report.lastError = waiting[waiting.length - 1].error.message;
  }
  return report;
}
