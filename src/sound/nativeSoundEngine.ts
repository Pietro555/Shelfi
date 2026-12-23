import type { AudioPlayer } from 'expo-audio';

import { appLog, errorText } from '@/log/log';

import { ensureUiAudioMode } from './audioMode';
import type { SoundName } from './sounds';

// Pliki dźwięków i moduł natywny ładowane dopiero przy pierwszym dźwięku.
const FILES: Record<SoundName, () => number> = {
  scan: () => require('../../assets/sounds/scan.wav'),
  scanDuplicate: () => require('../../assets/sounds/scanDuplicate.wav'),
  added: () => require('../../assets/sounds/added.wav'),
  sleeveCd: () => require('../../assets/sounds/sleeveCd.wav'),
  sleeveVinyl: () => require('../../assets/sounds/sleeveVinyl.wav'),
  tick: () => require('../../assets/sounds/tick.wav'),
  ding: () => require('../../assets/sounds/ding.wav'),
};

/** Dźwięki interfejsu są ciche – mają towarzyszyć, nie zaskakiwać. */
const VOLUME = 0.6;
/** Szelest koperty gra przy każdym wejściu w płytę, więc jest wyraźnie cichszy (po teście Seby). */
const VOLUMES: Partial<Record<SoundName, number>> = { sleeveCd: 0.25, sleeveVinyl: 0.25 };

const players = new Map<SoundName, AudioPlayer>();

function player(name: SoundName): AudioPlayer {
  let p = players.get(name);
  if (!p) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- leniwe ładowanie modułu natywnego
    const { createAudioPlayer } = require('expo-audio') as typeof import('expo-audio');
    p = createAudioPlayer(FILES[name]());
    p.volume = VOLUMES[name] ?? VOLUME;
    players.set(name, p);
  }
  return p;
}

/** Krótkie dźwięki przez `expo-audio`: jeden odtwarzacz na dźwięk, tworzony przy pierwszym użyciu. */
export const nativeSoundEngine = {
  play(name: SoundName) {
    // Najpierw tryb dźwięku – inaczej pierwszy dźwięk zagrałby w domyślnym trybie (np. zatrzymałby muzykę innej aplikacji).
    void ensureUiAudioMode()
      .then(() => {
        const p = player(name);
        // Ten sam dźwięk szybko po sobie (tykanie losowania) zaczyna od początku.
        void p.seekTo(0).catch(() => {});
        p.play();
      })
      .catch((e: unknown) => appLog.warn('dźwięk', `${name}: ${errorText(e)}`));
  },
};
