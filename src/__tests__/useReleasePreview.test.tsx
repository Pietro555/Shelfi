import { act, renderHook } from '@testing-library/react-native';

import type { ExtrasPatch } from '@/add/releaseExtras';
import { useReleasePreview } from '@/add/useReleasePreview';
import type { NewAlbum } from '@/shelf/types';

const release: NewAlbum = {
  mbid: 'rel',
  source: 'MUSICBRAINZ',
  title: 'Bridge',
  artists: [{ artist: { mbid: 'a1', name: 'Simon' } }],
  tracks: [],
};

type On = { patch: (p: ExtrasPatch) => void; file: (path: string) => void; discard: (path: string) => void };

/** Sterowane ręcznie doładowanie: test wysyła łatki i pliki, a potem kończy. */
function setup(loadRelease: (mbid: string) => Promise<NewAlbum> = async () => structuredClone(release)) {
  let on!: On;
  let finish!: () => void;
  const deleteFile = jest.fn();
  const deps = {
    loadRelease,
    loadExtras: (_album: NewAlbum, handlers: On) => {
      on = handlers;
      return new Promise<void>((resolve) => {
        finish = resolve;
      });
    },
    deleteFile,
  };
  return { deps, deleteFile, on: () => on, finish: () => finish() };
}

test('album widać przed końcem doładowania, a łatki pojawiają się po kolei', async () => {
  const t = setup();
  const { result } = await renderHook(() => useReleasePreview('rel', t.deps));
  expect(result.current.album?.title).toBe('Bridge');
  expect(result.current.extrasLoading).toBe(true);

  await act(async () => t.on().patch({ kind: 'cover', path: '/f/c.jpg' }));
  expect(result.current.album?.coverPath).toBe('/f/c.jpg');
  await act(async () =>
    t.on().patch({ kind: 'artist', mbid: 'a1', bio: 'Opis', bioLang: 'pl', bioSourceUrl: 'u', imagePath: null }),
  );
  expect(result.current.album?.coverPath).toBe('/f/c.jpg');
  expect(result.current.album?.artists[0].artist.bio).toBe('Opis');

  await act(async () => t.finish());
  expect(result.current.extrasLoading).toBe(false);
});

test('wyjście bez dodania kasuje wszystkie pobrane pliki podglądu', async () => {
  const t = setup();
  const { unmount } = await renderHook(() => useReleasePreview('rel', t.deps));
  await act(async () => {
    t.on().file('/f/c.jpg');
    t.on().file('/f/a.jpg');
  });
  await unmount();
  expect(t.deleteFile.mock.calls).toEqual([['/f/c.jpg'], ['/f/a.jpg']]);
});

test('plik, który dotrze po wyjściu z ekranu, jest kasowany od razu', async () => {
  const t = setup();
  const { unmount } = await renderHook(() => useReleasePreview('rel', t.deps));
  await unmount();
  t.on().file('/f/late.jpg');
  expect(t.deleteFile).toHaveBeenCalledWith('/f/late.jpg');
});

test('spóźniony plik (po limicie czasu) jest kasowany od razu, nawet po dodaniu', async () => {
  const t = setup();
  const { result } = await renderHook(() => useReleasePreview('rel', t.deps));
  await act(async () => result.current.markAdded());
  t.on().discard('/f/late.jpg');
  expect(t.deleteFile).toHaveBeenCalledWith('/f/late.jpg');
});

test('po dodaniu płyty nic nie jest kasowane', async () => {
  const t = setup();
  const { result, unmount } = await renderHook(() => useReleasePreview('rel', t.deps));
  await act(async () => t.on().file('/f/c.jpg'));
  await act(async () => t.finish());
  await act(async () => result.current.markAdded());
  await unmount();
  expect(t.deleteFile).not.toHaveBeenCalled();
});

test('waitForExtras czeka na koniec doładowania i zwraca album ze wszystkimi łatkami', async () => {
  const t = setup();
  const { result } = await renderHook(() => useReleasePreview('rel', t.deps));
  let waited: NewAlbum | null | undefined;
  await act(async () => {
    void result.current.waitForExtras().then((a) => (waited = a));
  });
  expect(waited).toBeUndefined();
  await act(async () => {
    t.on().patch({ kind: 'disc', path: '/f/d.jpg' });
    t.finish();
  });
  expect(waited?.discImagePath).toBe('/f/d.jpg');
});

test('waitForExtras po wyjściu z ekranu zwraca null (płyta nie zostanie dodana)', async () => {
  const t = setup();
  const { result, unmount } = await renderHook(() => useReleasePreview('rel', t.deps));
  const wait = result.current.waitForExtras();
  await unmount();
  t.finish();
  await expect(wait).resolves.toBeNull();
});

test('błąd pobrania wydania trafia do error', async () => {
  const boom = new Error('MB');
  const t = setup(async () => {
    throw boom;
  });
  const { result } = await renderHook(() => useReleasePreview('rel', t.deps));
  expect(result.current.error).toBe(boom);
  expect(result.current.album).toBeNull();
});
