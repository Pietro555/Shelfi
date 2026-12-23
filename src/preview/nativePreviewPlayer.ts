import type { AudioPlayer, AudioStatus } from 'expo-audio';

import { appLog, errorText } from '@/log/log';
import { setSharedAudioMode } from '@/sound/audioMode';

import type { PreviewPlayer, PreviewStatus } from './player';

const TAG = 'odsłuch';
/** Po tylu ms bez dźwięku dziennik dostaje wpis ze stanem odtwarzacza. */
const SILENCE_MS = 8000;

let shared: AudioPlayer | null = null;
const listeners = new Set<(status: PreviewStatus) => void>();
let lastState = '';
let silence: ReturnType<typeof setTimeout> | null = null;

function describe(s: AudioStatus): string {
  return `stan=${s.playbackState}, gra=${s.playing}, wczytany=${s.isLoaded}, buforuje=${s.isBuffering}`;
}

function clearSilence() {
  if (silence) clearTimeout(silence);
  silence = null;
}

function fail(message: string) {
  clearSilence();
  appLog.error(TAG, message);
  listeners.forEach((l) => l({ playing: false, positionSec: 0, durationSec: 0, finished: false, error: message }));
}

function onStatus(s: AudioStatus) {
  if (s.error) {
    fail(`Błąd odtwarzacza: ${s.error} (${describe(s)})`);
    return;
  }
  const state = describe(s);
  if (state !== lastState) {
    lastState = state;
    appLog.info(TAG, state);
  }
  if (s.playing && s.currentTime > 0) clearSilence();
  listeners.forEach((l) =>
    l({
      playing: s.playing,
      positionSec: s.currentTime,
      durationSec: s.duration,
      finished: s.didJustFinish,
      error: null,
    }),
  );
}

function audio(): AudioPlayer {
  if (!shared) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- leniwe ładowanie modułu natywnego
    const { createAudioPlayer } = require('expo-audio') as typeof import('expo-audio');
    const p = createAudioPlayer(null, { updateInterval: 250 });
    p.addListener('playbackStatusUpdate', onStatus);
    shared = p;
  }
  return shared;
}

/** Wywołanie odtwarzacza; wyjątek modułu natywnego trafia do dziennika i na ekran zamiast ginąć. */
function attempt(what: string, action: () => void) {
  try {
    action();
  } catch (e) {
    fail(`${what}: ${errorText(e)}`);
  }
}

/** Wspólny odtwarzacz fragmentów: odsłuch przejmuje dźwięk (inna muzyka pauzuje), po zatrzymaniu oddaje. */
export const nativePreviewPlayer: PreviewPlayer = {
  play(url) {
    appLog.info(TAG, `Start: ${url}`);
    lastState = '';
    clearSilence();
    void setSharedAudioMode('preview');
    attempt('Start fragmentu', () => {
      const p = audio();
      p.replace({ uri: url });
      p.play();
      silence = setTimeout(() => {
        silence = null;
        appLog.warn(TAG, `Brak dźwięku po ${SILENCE_MS / 1000} s: ${describe(p.currentStatus)}`);
      }, SILENCE_MS);
    });
  },
  pause() {
    clearSilence();
    shared?.pause();
  },
  resume() {
    attempt('Wznowienie', () => shared?.play());
  },
  stop() {
    clearSilence();
    if (!shared) return;
    shared.pause();
    void setSharedAudioMode('ui');
  },
  seekTo(seconds) {
    void shared?.seekTo(seconds).catch((e: unknown) => appLog.warn(TAG, `Przewijanie: ${errorText(e)}`));
  },
  subscribe(listener) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};
