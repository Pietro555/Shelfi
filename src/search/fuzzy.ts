/**
 * Porównywanie słów z tolerancją literówek. Wejście już po `foldText` (małe litery, bez polskich znaków).
 * Liczone przy każdym znaku wpisanym w wyszukiwarkę półki, więc bez alokacji tablic na każde porównanie.
 */

/** Ile literówek dopuszczamy w słowie zapytania: krótkie słowa i liczby (rok, numer) muszą być dokładne. */
export function typoBudget(word: string): 0 | 1 | 2 {
  const n = word.length;
  if (n <= 3 || /\d/.test(word)) return 0;
  return n <= 7 ? 1 : 2;
}

// Trzy wiersze tabeli DP współdzielone przez wszystkie wywołania (JS jest jednowątkowy).
let rows = [new Int32Array(32), new Int32Array(32), new Int32Array(32)];

/**
 * Odległość edycyjna z przestawieniem sąsiednich liter (wariant OSA Damerau-Levenshteina).
 * Liczy tylko do `max`: przy większej odległości zwraca `max + 1`.
 */
export function editDistance(a: string, b: string, max: number): number {
  const n = a.length;
  const m = b.length;
  if (Math.abs(n - m) > max) return max + 1;
  if (rows[0].length <= m) rows = [new Int32Array(m + 1), new Int32Array(m + 1), new Int32Array(m + 1)];
  let [prev2, prev, cur] = rows;
  for (let j = 0; j <= m; j++) prev[j] = j;
  for (let i = 1; i <= n; i++) {
    const ai = a.charCodeAt(i - 1);
    cur[0] = i;
    let rowMin = i;
    for (let j = 1; j <= m; j++) {
      const bj = b.charCodeAt(j - 1);
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ai === bj ? 0 : 1));
      if (i > 1 && j > 1 && ai === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === bj) {
        v = Math.min(v, prev2[j - 2] + 1);
      }
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    [prev2, prev, cur] = [prev, cur, prev2];
  }
  return Math.min(prev[m], max + 1);
}

/** Czy wyraz z płyty to słowo zapytania z dopuszczalną liczbą literówek. */
export function fuzzyWordMatch(queryWord: string, word: string): boolean {
  const budget = typoBudget(queryWord);
  if (budget === 0) return queryWord === word;
  return editDistance(queryWord, word, budget) <= budget;
}
