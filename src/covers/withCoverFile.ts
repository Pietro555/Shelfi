export interface CoverFileOptions {
  /** Okładka zapisana dziś przy płycie (`null` przy dodawaniu). */
  current: string | null;
  /** Okładka z formularza: ta sama ścieżka = bez zmian, inna = nowe zdjęcie, `null` = usunięta. */
  chosen: string | null;
  /** Kopiuje wybrane zdjęcie do katalogu okładek, zwraca nową ścieżkę. */
  save: (uri: string) => string;
  remove: (path: string | null) => void;
}

/**
 * Zapis płyty z okładką bez osieroconych plików: nowe zdjęcie jest kopiowane przed zapisem, a stare usuwane
 * dopiero po udanym zapisie. Gdy zapis się nie uda, usuwana jest nowa kopia, a stara okładka zostaje.
 */
export function withCoverFile<T>(options: CoverFileOptions, write: (coverPath: string | null) => T): T {
  const { current, chosen, save, remove } = options;
  if (chosen === current) {
    return write(current);
  }
  const next = chosen ? save(chosen) : null;
  let result: T;
  try {
    result = write(next);
  } catch (e) {
    remove(next);
    throw e;
  }
  remove(current);
  return result;
}
