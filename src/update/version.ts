export type Version = [number, number, number];

/** `X.Y.Z` (opcjonalnie z `v` z przodu, jak w tagu wydania) albo `null`. */
export function parseVersion(s: string): Version | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(s.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** Czy `candidate` jest nowsza od `current` (porównanie liczbowe; nieprawidłowa wersja = nie). */
export function isNewerVersion(candidate: string, current: string): boolean {
  const a = parseVersion(candidate);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}
