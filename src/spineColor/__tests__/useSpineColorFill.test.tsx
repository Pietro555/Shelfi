import { renderHook, waitFor } from '@testing-library/react-native';

import { createTestDb } from '@/db/testing/testDb';
import { addAlbum, listShelf } from '@/shelf/repository';

import { useSpineColorFill } from '../useSpineColorFill';

const base = { source: 'MANUAL' as const, tracks: [], artists: [{ artist: { name: 'X' } }] };

test('liczy kolory tylko, gdy półka pokazuje grzbiety', async () => {
  const db = createTestDb();
  addAlbum(db, { ...base, title: 'A', coverPath: 'file:///a.jpg' });
  const compute = jest.fn(async () => '#aa0000');

  const { rerender } = await renderHook(
    ({ enabled }: { enabled: boolean }) => useSpineColorFill(db, enabled, listShelf(db), compute),
    { initialProps: { enabled: false } },
  );
  expect(compute).not.toHaveBeenCalled();

  await rerender({ enabled: true });
  await waitFor(() => expect(listShelf(db)[0].spineColor).toBe('#aa0000'));
  expect(compute).toHaveBeenCalledTimes(1);
});
