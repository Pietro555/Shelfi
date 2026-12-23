type Mode = { playsInSilentMode?: boolean; interruptionMode?: string };

const mockSetMode = jest.fn<Promise<void>, [Mode]>();
jest.mock('expo-audio', () => ({ setAudioModeAsync: (m: Mode) => mockSetMode(m) }));

/** Świeży moduł – tryb dźwięku jest wspólnym stanem aplikacji. */
function load() {
  jest.resetModules();
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- moduł ładowany od nowa w każdym teście
  return require('../audioMode') as typeof import('../audioMode');
}

beforeEach(() => mockSetMode.mockReset().mockResolvedValue(undefined));

test('tryb dzwonka (cichy, wibracje) nie wycisza ani dźwięków interfejsu, ani odsłuchu', async () => {
  const { setSharedAudioMode } = load();
  await setSharedAudioMode('ui');
  expect(mockSetMode).toHaveBeenLastCalledWith(
    expect.objectContaining({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' }),
  );
  await setSharedAudioMode('preview');
  expect(mockSetMode).toHaveBeenLastCalledWith(
    expect.objectContaining({ playsInSilentMode: true, interruptionMode: 'doNotMix' }),
  );
});

test('drugie wywołanie czeka na trwającą zmianę trybu, zamiast grać w starym', async () => {
  const { ensureUiAudioMode } = load();
  let finish = () => {};
  mockSetMode.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)));
  void ensureUiAudioMode();
  let ready = false;
  const second = ensureUiAudioMode().then(() => (ready = true));
  await Promise.resolve();
  await Promise.resolve();
  expect(ready).toBe(false);
  finish();
  await second;
  expect(mockSetMode).toHaveBeenCalledTimes(1);
});

test('błąd zmiany trybu nie jest wyjątkiem, a następna próba ustawia go ponownie', async () => {
  const { setSharedAudioMode } = load();
  mockSetMode.mockRejectedValueOnce(new Error('native'));
  await expect(setSharedAudioMode('preview')).resolves.toBeUndefined();
  await setSharedAudioMode('preview');
  expect(mockSetMode).toHaveBeenCalledTimes(2);
});
