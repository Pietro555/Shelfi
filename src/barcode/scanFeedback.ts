import { notificationAsync, NotificationFeedbackType } from 'expo-haptics';

import { playSound } from '@/sound/playSound';
import type { SoundName } from '@/sound/sounds';

/** `accepted` – kod przyjęty; `duplicate` – w trybie seryjnym kod jest już na liście. */
export type ScanFeedbackKind = 'accepted' | 'duplicate';

/**
 * Krótka wibracja i dźwięk (jeśli włączony w Ustawieniach) po odczycie kodu.
 * Błąd (np. brak silnika wibracji, web) nigdy nie przerywa skanowania.
 */
export async function scanFeedback(
  kind: ScanFeedbackKind,
  notify: (type: NotificationFeedbackType) => Promise<void> = notificationAsync,
  sound: (name: SoundName) => void = playSound,
): Promise<void> {
  sound(kind === 'accepted' ? 'scan' : 'scanDuplicate');
  try {
    await notify(kind === 'accepted' ? NotificationFeedbackType.Success : NotificationFeedbackType.Warning);
  } catch {
    // wibracja jest tylko dodatkiem
  }
}
