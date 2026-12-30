import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { refreshBackupReminder } from '@/backupReminder/notifications';
import { reminderStore } from '@/backupReminder/reminderStore';
import { useDb } from '@/db/DbProvider';
import { appLog, errorText } from '@/log/log';

import { runDeviceAutoBackup } from './autoBackupNative';

/** Po starcie czekamy chwilę, żeby kopia nie spowalniała pierwszego ekranu. */
const START_DELAY_MS = 5000;

/**
 * Automatyczna kopia: sprawdzana kilka sekund po starcie i przy wyjściu z aplikacji (przejście w tło).
 * Czy faktycznie zapisać – decyduje `shouldAutoBackup` (włączona, zmiany, minął okres).
 */
export function useAutoBackup(): void {
  const db = useDb();
  useEffect(() => {
    const store = reminderStore();
    if (Platform.OS === 'web' || !store) return;
    const run = async () => {
      try {
        const result = await runDeviceAutoBackup(db, store);
        if (result.kind === 'done') await refreshBackupReminder(db, store);
      } catch (e) {
        // kopia automatyczna nie może wywrócić aplikacji; błąd zapisu widać na półce i w karcie
        appLog.error('kopia', `Automatyczna kopia: ${errorText(e)}`);
      }
    };
    const timer = setTimeout(() => void run(), START_DELAY_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') void run();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [db]);
}
