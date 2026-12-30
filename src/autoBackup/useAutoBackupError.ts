import { useEffect, useState } from 'react';

import type { KeyValueStore } from '@/settings/kvStore';

import { loadAutoBackupSettings, loadAutoBackupStatus, onAutoBackupChange } from './settings';

function currentError(store: KeyValueStore | null): string | null {
  if (!store) return null;
  const { enabled, folderUri } = loadAutoBackupSettings(store);
  return enabled && folderUri ? loadAutoBackupStatus(store).error : null;
}

/** Błąd ostatniej automatycznej kopii (na bieżąco); `null`, gdy się udała albo kopia jest wyłączona. */
export function useAutoBackupError(store: KeyValueStore | null): string | null {
  const [error, setError] = useState(() => currentError(store));
  useEffect(() => {
    const read = () => setError(currentError(store));
    read();
    return onAutoBackupChange(read);
  }, [store]);
  return error;
}
