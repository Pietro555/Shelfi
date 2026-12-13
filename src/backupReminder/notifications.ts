import * as Notifications from 'expo-notifications';
import { AndroidImportance, SchedulableTriggerInputTypes } from 'expo-notifications';
import { Platform } from 'react-native';

import type { ShelfDb } from '@/db/types';
import type { KeyValueStore } from '@/theme/themeStorage';

import { collectionStamp, planReminder } from './plan';
import { loadBackupState, loadReminderSettings } from './reminderStorage';
import { syncReminder, type ReminderScheduler } from './syncReminder';

const ID = 'backup-reminder';
const CHANNEL = 'backup';
/** Adres ekranu otwieranego po stuknięciu w powiadomienie. */
export const REMINDER_URL = '/backup';

/** Lokalne powiadomienia (expo-notifications; działają też w Expo Go – zdalne push nie są używane). */
export const notificationScheduler: ReminderScheduler = {
  cancel: () => Notifications.cancelScheduledNotificationAsync(ID),
  schedule: async (date) => {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Przypomnienia o kopii zapasowej',
        importance: AndroidImportance.DEFAULT,
      });
    }
    await Notifications.scheduleNotificationAsync({
      identifier: ID,
      content: {
        title: 'Shelfi: czas na kopię zapasową',
        body: 'Kolekcja zmieniła się od ostatniej kopii. Zapisz kopię, żeby nie stracić płyt.',
        data: { url: REMINDER_URL },
      },
      trigger: { type: SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
    });
  },
};

/** Zgoda na powiadomienia (Android 13+ pyta użytkownika). */
export async function requestNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/** Przelicza i planuje przypomnienie na podstawie ustawień, ostatniej kopii i stanu kolekcji. */
export async function refreshBackupReminder(db: ShelfDb, store: KeyValueStore, now: number = Date.now()) {
  let date: Date | null;
  try {
    date = planReminder(loadReminderSettings(store), loadBackupState(store), collectionStamp(db), now);
  } catch {
    return; // przypomnienie to dodatek
  }
  await syncReminder(notificationScheduler, date);
}

/**
 * Wywołuje `onOpen`, gdy użytkownik stuknie w przypomnienie – także gdy to stuknięcie uruchomiło aplikację
 * (wtedy nasłuch jeszcze nie istniał). Zwraca funkcję wyrejestrowania.
 */
export function onReminderOpened(onOpen: () => void): () => void {
  try {
    const last = Notifications.getLastNotificationResponse();
    if (last?.notification.request.identifier === ID) {
      Notifications.clearLastNotificationResponse();
      onOpen();
    }
  } catch {
    // brak odczytu ostatniej odpowiedzi – zostaje nasłuch
  }
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    if (response.notification.request.identifier === ID) onOpen();
  });
  return () => sub.remove();
}
