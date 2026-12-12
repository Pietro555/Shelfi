import { act, renderHook } from '@testing-library/react-native';

import { usePreviewCoverCleanup } from '@/add/usePreviewCoverCleanup';

test('po dodaniu płyty okładka nie jest kasowana – ani przy ponownym renderze, ani przy wyjściu', async () => {
  const deleteFile = jest.fn();
  const { result, rerender, unmount } = await renderHook(
    ({ path }: { path: string | null }) => usePreviewCoverCleanup(path, deleteFile),
    { initialProps: { path: '/covers/c.jpg' } },
  );
  await act(async () => result.current.markAdded());
  await rerender({ path: '/covers/c.jpg' });
  await unmount();
  expect(deleteFile).not.toHaveBeenCalled();
});

test('wyjście z podglądu bez dodania kasuje pobraną okładkę', async () => {
  const deleteFile = jest.fn();
  const { unmount } = await renderHook(() => usePreviewCoverCleanup('/covers/c.jpg', deleteFile));
  await unmount();
  expect(deleteFile).toHaveBeenCalledWith('/covers/c.jpg');
});
