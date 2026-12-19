import type { AudioPlayer } from 'expo-audio';

import { setSharedAudioMode } from '@/sound/audioMode';

import type { PreviewPlayer, PreviewStatus } from './player';

let shared: AudioPlayer | null = null;

function audio(): AudioPlayer {
  if (!shared) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- leniwe ładowanie modułu natywnego
    const { createAudioPlayer } = require('expo-audio') as typeof import('expo-audio');
    shared = createAudioPlayer(null, { updateInterval: 250 });
  }
  return shared;
}

/** Wspólny odtwarzacz fragmentów: odsłuch przejmuje dźwięk (inna muzyka pauzuje), po zatrzymaniu oddaje. */
export const nativePreviewPlayer: PreviewPlayer = {
  play(url) {
    void setSharedAudioMode('preview');
    const p = audio();
    p.replace({ uri: url });
    p.play();
  },
  pause() {
    shared?.pause();
  },
  resume() {
    shared?.play();
  },
  stop() {
    if (!shared) return;
    shared.pause();
    void setSharedAudioMode('ui');
  },
  seekTo(seconds) {
    void shared?.seekTo(seconds).catch(() => {});
  },
  subscribe(listener) {
    const sub = audio().addListener('playbackStatusUpdate', (s) => {
      const status: PreviewStatus = {
        playing: s.playing,
        positionSec: s.currentTime,
        durationSec: s.duration,
        finished: s.didJustFinish,
      };
      listener(status);
    });
    return () => sub.remove();
  },
};
