import type { ThemeChoice } from './themes';

/** Synchroniczny magazyn klucz–wartość (w aplikacji `Storage` z `expo-sqlite/kv-store`). */
export interface KeyValueStore {
  getItemSync(key: string): string | null;
  setItemSync(key: string, value: string): void;
}

const KEY = 'shelfi.theme';
const CHOICES: readonly ThemeChoice[] = ['auto', 'light', 'dark', 'pink'];

export function loadThemeChoice(store: KeyValueStore): ThemeChoice {
  try {
    const value = store.getItemSync(KEY);
    return CHOICES.includes(value as ThemeChoice) ? (value as ThemeChoice) : 'auto';
  } catch {
    return 'auto';
  }
}

export function saveThemeChoice(store: KeyValueStore, choice: ThemeChoice): void {
  store.setItemSync(KEY, choice);
}
