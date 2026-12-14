import { defaultKvStore, type KeyValueStore } from '@/settings/kvStore';

/** Magazyn ustawień przypomnienia (`expo-sqlite/kv-store`); `null`, gdy niedostępny. */
export function reminderStore(): KeyValueStore | null {
  return defaultKvStore();
}
