/**
 * Licznik zmian w tabelach kolekcji (zdarzenia `addDatabaseChangeListener` z expo-sqlite).
 * Ekrany porównują wersję, żeby nie czytać całej półki przy każdym powrocie.
 * `null` = śledzenie nie działa (np. testy na better-sqlite3) – wtedy trzeba czytać zawsze.
 */
const SHELF_TABLES = new Set(['albums', 'artists', 'album_artists', 'tracks']);

type ChangeEvent = { tableName: string };
export type ChangeSubscribe = (listener: (event: ChangeEvent) => void) => unknown;

let version: number | null = null;
const listeners = new Set<() => void>();

export function startChangeTracking(subscribe: ChangeSubscribe): void {
  version = 0;
  subscribe((event) => {
    if (version === null || !SHELF_TABLES.has(event.tableName)) return;
    version += 1;
    listeners.forEach((listener) => listener());
  });
}

export function dbChangeVersion(): number | null {
  return version;
}

/** Słuchacz zmian w tabelach kolekcji; zwraca funkcję wypisującą. */
export function onDbChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Wyłącza śledzenie (testy). Zdarzenia z poprzedniej subskrypcji są potem ignorowane. */
export function resetChangeTracking(): void {
  version = null;
  listeners.clear();
}
