import { router } from 'expo-router';
import { useEffect } from 'react';

import { APP_VERSION } from '@/appVersion';
import { isOfflineMode } from '@/offline/offlineMode';
import { useDb } from '@/db/DbProvider';
import { defaultKvStore } from '@/settings/kvStore';

import { fetchReleaseNotes } from './releaseNotes';
import { hasAlbums, runWhatsNewOnStart } from './startup';

/** Chwila po starcie: półka zdąży się narysować, a nawigacja być gotowa. */
const START_DELAY_MS = 1500;

/** Po aktualizacji aplikacji, przy pierwszym starcie nowej wersji, otwiera ekran „Co nowego” (błędy po cichu). */
export function useWhatsNewOnStart(): void {
  const db = useDb();
  useEffect(() => {
    const store = defaultKvStore();
    // Tryb offline: opisu nie pobierzemy, a wersja nie jest oznaczana jako obejrzana – okno pokaże się później.
    if (!store || isOfflineMode()) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void runWhatsNewOnStart({
        store,
        currentVersion: APP_VERSION,
        hasCollection: () => hasAlbums(db),
        fetchNotes: (after, upTo) => fetchReleaseNotes({ after, upTo }),
        open: () => {
          if (!cancelled) router.push('/whats-new');
        },
      }).catch(() => {});
    }, START_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [db]);
}
