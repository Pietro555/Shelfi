import type { KeyValueStore } from '@/theme/themeStorage';

/** Magazyn ustawień przypomnienia (`expo-sqlite/kv-store`, jak motyw); `null`, gdy niedostępny. */
export function reminderStore(): KeyValueStore | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-sqlite/kv-store').Storage as KeyValueStore;
  } catch {
    return null;
  }
}
