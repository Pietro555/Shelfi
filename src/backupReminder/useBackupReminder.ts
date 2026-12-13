import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { useDb } from '@/db/DbProvider';

import { onReminderOpened, refreshBackupReminder, REMINDER_URL } from './notifications';
import { reminderStore } from './reminderStore';

/**
 * Przypomnienie o kopii: planowane przy starcie i przy przejściu aplikacji w tło (wtedy zmiany w kolekcji są
 * już zapisane); stuknięcie w powiadomienie otwiera ekran kopii.
 */
export function useBackupReminder(): void {
  const db = useDb();
  useEffect(() => {
    const store = reminderStore();
    if (Platform.OS === 'web' || !store) return;
    void refreshBackupReminder(db, store);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'background') void refreshBackupReminder(db, store);
    });
    const unsubscribe = onReminderOpened(() => router.push(REMINDER_URL));
    return () => {
      appState.remove();
      unsubscribe();
    };
  }, [db]);
}
