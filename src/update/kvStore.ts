import { defaultKvStore, type KeyValueStore } from '@/settings/kvStore';

/** Magazyn wyniku sprawdzania aktualizacji (`expo-sqlite/kv-store`); `null`, gdy niedostępny. */
export function updateKvStore(): KeyValueStore | null {
  return defaultKvStore();
}
