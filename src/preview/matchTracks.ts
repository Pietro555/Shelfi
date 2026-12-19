import { foldText } from '@/shelf/filterShelf';

/** Tytuł do porównań: bez dopisków w nawiasach i po myślniku („(Remastered)”, „- 2011 Remaster”), bez znaków. */
function key(title: string): string {
  return foldText(title)
    .replace(/[([{].*?[)\]}]/g, ' ')
    .replace(/\s[-–—]\s.*$/, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * Fragment dla każdego utworu z półki (w tej samej kolejności) albo `null`. Najpierw zgodne tytuły (kolejne
 * wystąpienia po kolei), a gdy obie listy mają tyle samo utworów – pozostałe według pozycji.
 */
export function matchTracks(
  shelf: { title: string }[],
  deezer: { title: string; preview: string | null }[],
): (string | null)[] {
  const used = new Set<number>();
  const match: (number | null)[] = shelf.map((t) => {
    const k = key(t.title);
    const j = deezer.findIndex((d, idx) => !used.has(idx) && key(d.title) === k);
    if (j < 0) return null;
    used.add(j);
    return j;
  });
  if (shelf.length === deezer.length) {
    match.forEach((j, i) => {
      if (j === null && !used.has(i)) {
        used.add(i);
        match[i] = i;
      }
    });
  }
  return match.map((j) => (j === null ? null : deezer[j].preview));
}
