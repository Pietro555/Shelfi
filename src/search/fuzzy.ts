/**
 * Porównywanie słów z tolerancją literówek. Wejście już po `foldText` (małe litery, bez polskich znaków).
 */

/** Ile literówek dopuszczamy w słowie zapytania: krótkie słowa muszą być dokładne. */
export function typoBudget(word: string): 0 | 1 | 2 {
  const n = [...word].length;
  if (n <= 3) return 0;
  return n <= 7 ? 1 : 2;
}

/**
 * Odległość edycyjna z przestawieniem sąsiednich liter (wariant OSA Damerau-Levenshteina).
 * Liczy tylko do `max`: przy większej odległości zwraca `max + 1`.
 */
export function editDistance(a: string, b: string, max: number): number {
  const s = [...a];
  const t = [...b];
  if (Math.abs(s.length - t.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: t.length + 1 }, (_, j) => j);
  for (let i = 1; i <= s.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= t.length; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && s[i - 1] === t[j - 2] && s[i - 2] === t[j - 1]) {
        v = Math.min(v, prev2[j - 2] + 1);
      }
      cur.push(v);
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return Math.min(prev[t.length], max + 1);
}

/** Czy wyraz z płyty to słowo zapytania z dopuszczalną liczbą literówek. */
export function fuzzyWordMatch(queryWord: string, word: string): boolean {
  const budget = typoBudget(queryWord);
  return editDistance(queryWord, word, budget) <= budget;
}
