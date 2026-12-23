import { appLog, errorText } from '@/log/log';

/**
 * Wspólny tryb dźwięku aplikacji. `ui` – dźwięki interfejsu grają razem z muzyką z innej aplikacji (nie zatrzymują
 * Spotify); `preview` – odsłuch fragmentu przejmuje dźwięk (inna muzyka pauzuje). Tryb dzwonka telefonu (normalny,
 * wibracje, cichy) nie wpływa na żaden z nich: o dźwięku decydują ustawienie „Dźwięki” w aplikacji i głośność
 * multimediów (decyzja Seby, 2026-12-23).
 */
export type AudioUse = 'ui' | 'preview';

let current: AudioUse | null = null;
/** Trwająca albo zakończona zmiana na `current`. */
let applied: Promise<void> = Promise.resolve();

/** Ustawia tryb; obietnica kończy się, gdy tryb obowiązuje (dźwięk uruchomiony wcześniej grałby w starym). */
export function setSharedAudioMode(use: AudioUse): Promise<void> {
  if (current !== use) {
    current = use;
    applied = apply(use);
  }
  return applied;
}

async function apply(use: AudioUse): Promise<void> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- leniwe ładowanie modułu natywnego
    const { setAudioModeAsync } = require('expo-audio') as typeof import('expo-audio');
    await setAudioModeAsync({
      interruptionMode: use === 'ui' ? 'mixWithOthers' : 'doNotMix',
      // Zawsze jawnie: pominięte pole Android w expo-audio 58 traktuje jak `false`, choć dokumentacja podaje `true`.
      // `false` sprawiłoby, że przy wibracji lub trybie cichym odtwarzacze pauzują.
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      allowsRecording: false,
    });
  } catch (e) {
    appLog.warn('dźwięk', `Tryb dźwięku „${use}”: ${errorText(e)}`);
    if (current === use) current = null;
  }
}

/** Tryb dla dźwięków interfejsu, o ile odsłuch fragmentu nie przejął już dźwięku. */
export function ensureUiAudioMode(): Promise<void> {
  return current === null ? setSharedAudioMode('ui') : applied;
}
