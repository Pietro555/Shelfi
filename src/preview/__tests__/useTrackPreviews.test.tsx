import { act, renderHook } from '@testing-library/react-native';

import type { DeezerAlbum } from '../deezer';
import type { PreviewPlayer, PreviewStatus } from '../player';
import { useTrackPreviews, type PreviewAlbum } from '../useTrackPreviews';

function fakePlayer() {
  let listener: ((s: PreviewStatus) => void) | null = null;
  const player = {
    play: jest.fn(),
    pause: jest.fn(),
    resume: jest.fn(),
    stop: jest.fn(),
    seekTo: jest.fn(),
    subscribe: jest.fn((l: (s: PreviewStatus) => void) => {
      listener = l;
      return () => {
        listener = null;
      };
    }),
  } satisfies PreviewPlayer;
  const emit = (s: Partial<PreviewStatus>) =>
    listener?.({ playing: true, positionSec: 0, durationSec: 30, finished: false, error: null, ...s });
  return { player, emit };
}

const album: PreviewAlbum = {
  barcode: '724384960650',
  artistCredit: 'Daft Punk',
  title: 'Discovery',
  tracks: [{ title: 'One More Time' }, { title: 'Aerodynamic' }, { title: 'Digital Love' }],
};

const deezer: DeezerAlbum = {
  id: 1,
  title: 'Discovery',
  artist: 'Daft Punk',
  tracks: [
    { title: 'One More Time', preview: 'u1', durationSec: null },
    { title: 'Aerodynamic', preview: null, durationSec: null },
    { title: 'Digital Love', preview: 'u3', durationSec: null },
  ],
};

async function setup(find = jest.fn().mockResolvedValue(deezer)) {
  const { player, emit } = fakePlayer();
  const hook = await renderHook(() => useTrackPreviews(album, { find, player }));
  await act(async () => {});
  return { ...hook, player, emit, find };
}

test('znalezione fragmenty: adresy przy utworach, brak fragmentu = null', async () => {
  const { result, find } = await setup();
  expect(find).toHaveBeenCalledWith({
    barcode: '724384960650',
    artist: 'Daft Punk',
    title: 'Discovery',
    tracks: album.tracks,
  });
  expect(result.current.status).toBe('ready');
  expect(result.current.available).toEqual([true, false, true]);
});

test('brak albumu albo błąd sieci – bez fragmentów, bez wyjątku', async () => {
  const none = await setup(jest.fn().mockResolvedValue(null));
  expect(none.result.current.status).toBe('none');
  const failed = await setup(jest.fn().mockRejectedValue(new Error('offline')));
  expect(failed.result.current.status).toBe('none');
  expect(failed.result.current.available).toEqual([false, false, false]);
});

test('stuknięcie: gra, drugie stuknięcie pauzuje, trzecie wznawia', async () => {
  const { result, player, emit } = await setup();
  await act(() => result.current.toggle(0));
  expect(player.play).toHaveBeenCalledWith('u1');
  expect(result.current.current).toBe(0);
  await act(() => emit({ playing: true, positionSec: 12 }));
  expect(result.current.playing).toBe(true);
  expect(result.current.positionSec).toBe(12);
  await act(() => result.current.toggle(0));
  expect(player.pause).toHaveBeenCalled();
  await act(() => emit({ playing: false }));
  await act(() => result.current.toggle(0));
  expect(player.resume).toHaveBeenCalled();
});

test('błąd odtwarzacza: widoczny, a ponowne stuknięcie zaczyna fragment od nowa', async () => {
  const { result, player, emit } = await setup();
  await act(() => result.current.toggle(0));
  await act(() => emit({ playing: false, error: 'Source error' }));
  expect(result.current).toMatchObject({ failed: true, playing: false, current: 0 });
  await act(() => result.current.toggle(0));
  expect(player.play).toHaveBeenCalledTimes(2);
  expect(player.resume).not.toHaveBeenCalled();
  expect(result.current).toMatchObject({ failed: false, playing: true });
});

test('koniec fragmentu: następny utwór z fragmentem, po ostatnim stop', async () => {
  const { result, player, emit } = await setup();
  await act(() => result.current.toggle(0));
  await act(() => emit({ finished: true, playing: false }));
  expect(player.play).toHaveBeenLastCalledWith('u3');
  expect(result.current.current).toBe(2);
  await act(() => emit({ finished: true, playing: false }));
  expect(result.current.current).toBeNull();
  expect(player.stop).toHaveBeenCalled();
});

test('utwór bez fragmentu nie gra; stop i odmontowanie zatrzymują odtwarzanie', async () => {
  const { result, player, unmount } = await setup();
  await act(() => result.current.toggle(1));
  expect(player.play).not.toHaveBeenCalled();
  await act(() => result.current.toggle(2));
  await act(() => result.current.stop());
  expect(result.current.current).toBeNull();
  expect(player.stop).toHaveBeenCalledTimes(1);
  await act(() => result.current.toggle(0));
  await unmount();
  expect(player.stop).toHaveBeenCalledTimes(2);
});

test('bez płyty (ekran jeszcze ładuje) – nic nie pobiera', async () => {
  const find = jest.fn();
  const { player } = fakePlayer();
  const { result } = await renderHook(() => useTrackPreviews(null, { find, player }));
  expect(find).not.toHaveBeenCalled();
  expect(result.current.status).toBe('none');
});

test('przewinięcie: odtwarzacz skacze w podane miejsce fragmentu, poza zakres – przycięte', async () => {
  const { result, player, emit } = await setup();
  await act(() => result.current.toggle(0));
  await act(() => emit({ positionSec: 3, durationSec: 30 }));
  await act(() => result.current.seek(18));
  expect(player.seekTo).toHaveBeenLastCalledWith(18);
  expect(result.current.positionSec).toBe(18);
  await act(() => result.current.seek(99));
  expect(player.seekTo).toHaveBeenLastCalledWith(30);
  await act(() => result.current.seek(-5));
  expect(player.seekTo).toHaveBeenLastCalledWith(0);
});
