/** Synchroniczny magazyn klucz–wartość (w aplikacji `Storage` z `expo-sqlite/kv-store`). */
export interface KeyValueStore {
  getItemSync(key: string): string | null;
  setItemSync(key: string, value: string): void;
  /** Na web baza startuje w tle i odczyt synchroniczny na starcie się nie udaje – wtedy pomaga ten. */
  getItemAsync?(key: string): Promise<string | null>;
}

/** Magazyn ustawień aplikacji (`expo-sqlite/kv-store`); `null`, gdy niedostępny (np. testy). */
export function defaultKvStore(): KeyValueStore | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- leniwe ładowanie modułu natywnego
    return require('expo-sqlite/kv-store').Storage as KeyValueStore;
  } catch {
    return null;
  }
}

export interface ChoiceSetting<T extends string> {
  /** Zapisana wartość albo domyślna (także przy błędzie odczytu). */
  load(store: KeyValueStore): T;
  save(store: KeyValueStore, value: T): void;
  /** Zapisana wartość odczytana asynchronicznie albo `null` (brak, błąd, magazyn bez odczytu async). */
  loadAsync(store: KeyValueStore): Promise<T | null>;
}

/** Ustawienie z listy dozwolonych wartości zapisane pod kluczem `key`. */
export function choiceSetting<T extends string>(key: string, values: readonly T[], fallback: T): ChoiceSetting<T> {
  const isValue = (v: unknown): v is T => values.includes(v as T);
  return {
    load(store) {
      try {
        const value = store.getItemSync(key);
        return isValue(value) ? value : fallback;
      } catch {
        return fallback;
      }
    },
    save(store, value) {
      store.setItemSync(key, value);
    },
    async loadAsync(store) {
      try {
        const value = await store.getItemAsync?.(key);
        return isValue(value) ? value : null;
      } catch {
        return null;
      }
    },
  };
}
