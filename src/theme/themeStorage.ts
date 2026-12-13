import type { ThemeChoice } from './themes';

/** Synchroniczny magazyn klucz–wartość (w aplikacji `Storage` z `expo-sqlite/kv-store`). */
export interface KeyValueStore {
  getItemSync(key: string): string | null;
  setItemSync(key: string, value: string): void;
  /** Na web baza startuje w tle i odczyt synchroniczny na starcie się nie udaje – wtedy pomaga ten. */
  getItemAsync?(key: string): Promise<string | null>;
}

const KEY = 'shelfi.theme';
const CHOICES: readonly ThemeChoice[] = ['auto', 'light', 'dark', 'pink'];
const isChoice = (v: unknown): v is ThemeChoice => CHOICES.includes(v as ThemeChoice);

export function loadThemeChoice(store: KeyValueStore): ThemeChoice {
  try {
    const value = store.getItemSync(KEY);
    return isChoice(value) ? value : 'auto';
  } catch {
    return 'auto';
  }
}

export function saveThemeChoice(store: KeyValueStore, choice: ThemeChoice): void {
  store.setItemSync(KEY, choice);
}

/** Zapisany wybór odczytany asynchronicznie albo `null` (brak, błąd, magazyn bez odczytu async). */
export async function loadThemeChoiceAsync(store: KeyValueStore): Promise<ThemeChoice | null> {
  try {
    const value = await store.getItemAsync?.(KEY);
    return isChoice(value) ? value : null;
  } catch {
    return null;
  }
}
