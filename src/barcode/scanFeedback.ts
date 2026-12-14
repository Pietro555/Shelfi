import { notificationAsync, NotificationFeedbackType } from 'expo-haptics';

/** `accepted` – kod przyjęty; `duplicate` – w trybie seryjnym kod jest już na liście. */
export type ScanFeedbackKind = 'accepted' | 'duplicate';

/** Krótka wibracja po odczycie kodu. Błąd (np. brak silnika wibracji, web) nigdy nie przerywa skanowania. */
export async function scanFeedback(
  kind: ScanFeedbackKind,
  notify: (type: NotificationFeedbackType) => Promise<void> = notificationAsync,
): Promise<void> {
  try {
    await notify(kind === 'accepted' ? NotificationFeedbackType.Success : NotificationFeedbackType.Warning);
  } catch {
    // wibracja jest tylko dodatkiem
  }
}
