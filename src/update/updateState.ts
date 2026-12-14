import { useSyncExternalStore } from 'react';

import type { KeyValueStore } from '@/theme/themeStorage';

import type { FetchedRelease, LatestRelease } from './githubRelease';
import { checkForUpdate, loadCachedUpdate } from './updateCheck';

/** Dostępna aktualizacja w pamięci – wspólna dla półki (kropka) i Ustawień (karta). */
let current: LatestRelease | null = null;
const listeners = new Set<() => void>();

export function getUpdate(): LatestRelease | null {
  return current;
}

export function setUpdate(release: LatestRelease | null): void {
  if (release?.version === current?.version && release?.url === current?.url && release?.size === current?.size) return;
  current = release;
  listeners.forEach((l) => l());
}

export function subscribeUpdate(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAvailableUpdate(): LatestRelease | null {
  return useSyncExternalStore(subscribeUpdate, getUpdate, getUpdate);
}

/** Na starcie: od razu wynik z pamięci (działa offline), potem sprawdzenie (najwyżej raz na dobę). */
export async function runStartupUpdateCheck(
  store: KeyValueStore | null,
  currentVersion: string,
  fetchRelease?: () => Promise<FetchedRelease | null>,
  now?: number,
): Promise<void> {
  setUpdate(loadCachedUpdate(store, currentVersion));
  const result = await checkForUpdate({ store, currentVersion, fetchRelease, now });
  if (result.status === 'available') setUpdate(result.release);
  else if (result.status === 'none') setUpdate(null);
}
