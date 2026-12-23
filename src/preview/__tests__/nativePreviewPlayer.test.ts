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
  replace: jest.fn((_: object) => {}),
  play: jest.fn(),
  pause: jest.fn(),
};
const mockSetMode = jest.fn<Promise<void>, [object]>(() => Promise.resolve());
jest.mock('expo-audio', () => ({
  createAudioPlayer: () => mockAudio,
  setAudioModeAsync: (m: object) => mockSetMode(m),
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
/** Czeka na ustawienie trybu dźwięku przed startem. */
const settle = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};
const texts = () => appLog.entries().map((e) => e.text);

let seen: PreviewStatus[];
let off: () => void;
beforeEach(() => {
  jest.useFakeTimers();
  appLog.clear();
  jest.clearAllMocks();
  seen = [];
  off = nativePreviewPlayer.subscribe((s) => seen.push(s));
});
afterEach(() => {
  off();
  nativePreviewPlayer.stop();
  jest.useRealTimers();
});

test('błąd odtwarzacza trafia na ekran i do dziennika, adres bez tokenu', async () => {
  nativePreviewPlayer.play('https://cdn.example/a.mp3?hdnea=tajne');
  await settle();
  mockAudio.emit({ ...base, playing: false, playbackState: 'idle', error: 'Source error' });
  expect(seen[seen.length - 1]).toMatchObject({ playing: false, error: expect.stringContaining('Source error') });
  expect(texts()[0]).toBe('Start: https://cdn.example/a.mp3?…');
  expect(appLog.entries().some((e) => e.level === 'error' && e.text.includes('Source error'))).toBe(true);
});

test('wyjątek modułu natywnego nie ginie i nie wywraca ekranu', async () => {
  mockAudio.replace.mockImplementationOnce(() => {
    throw new Error('native');
  });
  expect(() => nativePreviewPlayer.play('https://a.pl/x.mp3')).not.toThrow();
  await settle();
  expect(seen[seen.length - 1].error).toContain('native');
});

test('cisza bez błędu: po 8 s wpis ze stanem; gdy gra – bez wpisu', async () => {
  nativePreviewPlayer.play('https://a.pl/x.mp3');
  await settle();
  jest.advanceTimersByTime(8000);
  expect(texts().some((t) => t.startsWith('Brak dźwięku po 8 s: stan=buffering'))).toBe(true);
  appLog.clear();
  nativePreviewPlayer.play('https://a.pl/x.mp3');
  await settle();
  mockAudio.emit({ ...base, currentTime: 0.5 });
  jest.advanceTimersByTime(8000);
  expect(texts().some((t) => t.startsWith('Brak dźwięku'))).toBe(false);
});

test('powtarzający się stan zapisuje się raz', async () => {
  nativePreviewPlayer.play('https://a.pl/x.mp3');
  await settle();
  for (let i = 1; i < 5; i++) mockAudio.emit({ ...base, currentTime: i / 4 });
  expect(texts().filter((t) => t.startsWith('stan=ready'))).toHaveLength(1);
  expect(seen).toHaveLength(4);
});

test('start dopiero po ustawieniu trybu, który gra także przy wibracji i w trybie cichym', async () => {
  let ready = () => {};
  mockSetMode.mockReturnValueOnce(new Promise<void>((resolve) => (ready = resolve)));
  nativePreviewPlayer.play('https://a.pl/x.mp3');
  await settle();
  expect(mockSetMode).toHaveBeenLastCalledWith(expect.objectContaining({ playsInSilentMode: true }));
  expect(mockAudio.play).not.toHaveBeenCalled();
  ready();
  await settle();
  expect(mockAudio.replace).toHaveBeenCalledWith({ uri: 'https://a.pl/x.mp3' });
  expect(mockAudio.play).toHaveBeenCalledTimes(1);
});

test('zatrzymanie, pauza albo inny utwór w trakcie ustawiania trybu', async () => {
  nativePreviewPlayer.play('https://a.pl/1.mp3');
  nativePreviewPlayer.stop();
  await settle();
  expect(mockAudio.replace).not.toHaveBeenCalled();

  nativePreviewPlayer.play('https://a.pl/2.mp3');
  nativePreviewPlayer.play('https://a.pl/3.mp3');
  nativePreviewPlayer.pause();
  await settle();
  expect(mockAudio.replace.mock.calls).toEqual([[{ uri: 'https://a.pl/3.mp3' }]]);
  expect(mockAudio.play).not.toHaveBeenCalled();
  nativePreviewPlayer.resume();
  expect(mockAudio.play).toHaveBeenCalledTimes(1);
});
