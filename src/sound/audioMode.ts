import { appLog, errorText } from '@/log/log';

/**
 * Wspólny tryb dźwięku aplikacji. `ui` – dźwięki interfejsu grają razem z muzyką z innej aplikacji
 * (nie zatrzymują Spotify); `preview` – odsłuch fragmentu utworu przejmuje dźwięk (inna muzyka pauzuje).
 */
export type AudioUse = 'ui' | 'preview';

let current: AudioUse | null = null;

export async function setSharedAudioMode(use: AudioUse): Promise<void> {
  if (current === use) return;
  current = use;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- leniwe ładowanie modułu natywnego
    const { setAudioModeAsync } = require('expo-audio') as typeof import('expo-audio');
    await setAudioModeAsync({
      interruptionMode: use === 'ui' ? 'mixWithOthers' : 'doNotMix',
      shouldPlayInBackground: false,
      allowsRecording: false,
    });
  } catch (e) {
    appLog.warn('dźwięk', `Tryb dźwięku „${use}”: ${errorText(e)}`);
    current = null;
  }
}

/** Tryb dla dźwięków interfejsu, o ile odsłuch fragmentu nie przejął już dźwięku. */
export function ensureUiAudioMode(): Promise<void> {
  return current === null ? setSharedAudioMode('ui') : Promise.resolve();
}
