import { foldText } from '@/shelf/filterShelf';

/** Utwór z półki: tytuł i (jeśli znany) czas. */
export interface ShelfTrack {
  title: string;
  lengthMs?: number | null;
}

/** Utwór z Deezera: tytuł, fragment i (jeśli znany) czas w sekundach. */
export interface PreviewTrack {
  title: string;
  preview: string | null;
  durationSec?: number | null;
}

/** Ten sam tytuł, ale czas różny o więcej – to inna piosenka (albo zupełnie inna wersja). */
const SAME_TITLE_MAX_DIFF_SEC = 25;
/** Inny tytuł na tej samej pozycji uznajemy za ten sam utwór tylko przy prawie równym czasie. */
const SAME_POSITION_MAX_DIFF_SEC = 3;

/**
 * Tytuł do porównań: małe litery bez znaków diakrytycznych, „×” jako „x”, „−” jako „-”, bez dopisków w nawiasach i po myślniku
 * („(Deluxe Edition)”, „- 2011 Remaster”) i bez interpunkcji. Tytuł z samych symboli (np. „÷”) zostaje symbolem.
 */
export function titleKey(title: string): string {
  const base = foldText(title)
    .replace(/×/g, 'x')
    // Różne kreski (minus „−”, półpauza, pauza) jako zwykły łącznik.
    .replace(/[−–—‐]/g, '-')
    .replace(/[([{].*?[)\]}]/g, ' ')
    .replace(/\s-\s.*$/, ' ');
  const words = base.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return words || base.replace(/\s+/g, '');
}

/** Różnica czasów w sekundach albo `null`, gdy któregoś brak. */
function durationDiff(shelf: ShelfTrack, deezer: PreviewTrack): number | null {
  if (shelf.lengthMs == null || deezer.durationSec == null) return null;
  return Math.abs(shelf.lengthMs / 1000 - deezer.durationSec);
}

/**
 * Fragment dla każdego utworu z półki (w tej samej kolejności) albo `null`. Najpierw zgodne tytuły (kolejne wystąpienia
 * po kolei) o zbliżonym czasie; gdy obie listy mają tyle samo utworów, pozostałe według pozycji, ale tylko przy prawie
 * równym czasie – lepiej brak fragmentu niż fragment innej piosenki.
 */
export function matchTracks(shelf: ShelfTrack[], deezer: PreviewTrack[]): (string | null)[] {
  const used = new Set<number>();
  const match: (number | null)[] = shelf.map((t) => {
    const k = titleKey(t.title);
    const j = deezer.findIndex((d, idx) => {
      if (used.has(idx) || titleKey(d.title) !== k) return false;
      const diff = durationDiff(t, d);
      return diff === null || diff <= SAME_TITLE_MAX_DIFF_SEC;
    });
    if (j < 0) return null;
    used.add(j);
    return j;
  });
  if (shelf.length === deezer.length) {
    match.forEach((j, i) => {
      if (j !== null || used.has(i)) return;
      const diff = durationDiff(shelf[i], deezer[i]);
      if (diff !== null && diff <= SAME_POSITION_MAX_DIFF_SEC) {
        used.add(i);
        match[i] = i;
      }
    });
  }
  return match.map((j) => (j === null ? null : deezer[j].preview));
}
