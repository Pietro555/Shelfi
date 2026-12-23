import { appLog } from '@/log/log';

import { nativePreviewPlayer } from '../nativePreviewPlayer';
import type { PreviewStatus } from '../player';

const mockAudio = {
  emit: (_: object) => {},
  currentStatus: { playbackState: 'buffering', playing: true, isLoaded: false, isBuffering: true },
  addListener: jest.fn((_: string, l: (s: object) => void) => {
    mockAudio.emit = l;
    return { remove: jest.fn() };
  }),
  replace: jest.fn(),
  play: jest.fn(),
  pause: jest.fn(),
};
jest.mock('expo-audio', () => ({
  createAudioPlayer: () => mockAudio,
  setAudioModeAsync: () => Promise.resolve(),
}));

const base = {
  playbackState: 'ready',
  playing: true,
  isLoaded: true,
  isBuffering: false,
  currentTime: 0,
  duration: 30,
  didJustFinish: false,
  error: null,
};
const texts = () => appLog.entries().map((e) => e.text);

let seen: PreviewStatus[];
let off: () => void;
beforeEach(() => {
  jest.useFakeTimers();
  appLog.clear();
  seen = [];
  off = nativePreviewPlayer.subscribe((s) => seen.push(s));
});
afterEach(() => {
  off();
  nativePreviewPlayer.stop();
  jest.useRealTimers();
});

test('błąd odtwarzacza trafia na ekran i do dziennika, adres bez tokenu', () => {
  nativePreviewPlayer.play('https://cdn.example/a.mp3?hdnea=tajne');
  mockAudio.emit({ ...base, playing: false, playbackState: 'idle', error: 'Source error' });
  expect(seen[seen.length - 1]).toMatchObject({ playing: false, error: expect.stringContaining('Source error') });
  expect(texts()[0]).toBe('Start: https://cdn.example/a.mp3?…');
  expect(appLog.entries().some((e) => e.level === 'error' && e.text.includes('Source error'))).toBe(true);
});

test('wyjątek modułu natywnego nie ginie i nie wywraca ekranu', () => {
  mockAudio.replace.mockImplementationOnce(() => {
    throw new Error('native');
  });
  expect(() => nativePreviewPlayer.play('https://a.pl/x.mp3')).not.toThrow();
  expect(seen[seen.length - 1].error).toContain('native');
});

test('cisza bez błędu: po 8 s wpis ze stanem; gdy gra – bez wpisu', () => {
  nativePreviewPlayer.play('https://a.pl/x.mp3');
  jest.advanceTimersByTime(8000);
  expect(texts().some((t) => t.startsWith('Brak dźwięku po 8 s: stan=buffering'))).toBe(true);
  appLog.clear();
  nativePreviewPlayer.play('https://a.pl/x.mp3');
  mockAudio.emit({ ...base, currentTime: 0.5 });
  jest.advanceTimersByTime(8000);
  expect(texts().some((t) => t.startsWith('Brak dźwięku'))).toBe(false);
});

test('powtarzający się stan zapisuje się raz', () => {
  nativePreviewPlayer.play('https://a.pl/x.mp3');
  for (let i = 1; i < 5; i++) mockAudio.emit({ ...base, currentTime: i / 4 });
  expect(texts().filter((t) => t.startsWith('stan=ready'))).toHaveLength(1);
  expect(seen).toHaveLength(4);
});
