import { albums } from '@/db/schema';
import type { ShelfDb } from '@/db/types';
import type { KeyValueStore } from '@/settings/kvStore';

import type { ReleaseNote } from './releaseNotes';
import { decideWhatsNew, markWhatsNewSeen } from './whatsNewState';

/** Opisy pobrane na starcie, czekające na ekran „Co nowego” (bez nich ekran pobiera opis bieżącej wersji). */
let pending: ReleaseNote[] | null = null;

export function takePendingNotes(): ReleaseNote[] | null {
  const notes = pending;
  pending = null;
  return notes;
}

/** Czy na półce jest choć jedna płyta (odróżnia aktualizację z wersji sprzed „Co nowego” od świeżej instalacji). */
export function hasAlbums(db: ShelfDb): boolean {
  return db.select({ id: albums.id }).from(albums).limit(1).get() !== undefined;
}

/**
 * Po starcie: jeśli zainstalowano nowszą wersję, pobiera opisy wydań i otwiera ekran. Bez internetu nic nie zapisuje
 * (kolejny start spróbuje znów), a gdy opisu nie ma na GitHubie, tylko zapamiętuje wersję.
 */
export async function runWhatsNewOnStart(opts: {
  store: KeyValueStore;
  currentVersion: string;
  hasCollection: () => boolean;
  fetchNotes: (after: string | null, upTo: string) => Promise<ReleaseNote[] | null>;
  open: () => void;
  now?: number;
}): Promise<void> {
  const { store, currentVersion, hasCollection, fetchNotes, open, now } = opts;
  const decision = decideWhatsNew({ store, currentVersion, hasCollection: hasCollection(), now });
  if (!decision.show) return;
  const notes = await fetchNotes(decision.after, currentVersion);
  if (!notes) return;
  markWhatsNewSeen(store, currentVersion);
  if (notes.length === 0) return;
  pending = notes;
  open();
}
