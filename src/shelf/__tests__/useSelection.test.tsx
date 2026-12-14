import { act, renderHook } from '@testing-library/react-native';

import { useSelection } from '../useSelection';

test('przytrzymanie włącza tryb, stuknięcie przełącza, odznaczenie ostatniej kończy tryb', async () => {
  const { result } = await renderHook(() => useSelection(['a', 'b', 'c']));
  expect(result.current.active).toBe(false);
  await act(async () => result.current.start('a'));
  expect(result.current.active).toBe(true);
  expect([...result.current.selected]).toEqual(['a']);
  await act(async () => result.current.toggle('b'));
  expect(result.current.selected.size).toBe(2);
  await act(async () => result.current.toggle('a'));
  await act(async () => result.current.toggle('b'));
  expect(result.current.active).toBe(false);
});

test('przytrzymanie w trybie zaznaczania dokłada płytę, „zaznacz wszystkie” i „wyczyść”', async () => {
  const { result } = await renderHook(() => useSelection(['a', 'b', 'c']));
  await act(async () => result.current.start('a'));
  await act(async () => result.current.start('b'));
  expect(result.current.selected.size).toBe(2);
  await act(async () => result.current.selectAll(['b', 'c']));
  expect([...result.current.selected].sort()).toEqual(['a', 'b', 'c']);
  await act(async () => result.current.clear());
  expect(result.current.active).toBe(false);
});

test('płyty, których już nie ma, wypadają z zaznaczenia', async () => {
  const { result, rerender } = await renderHook(({ ids }: { ids: string[] }) => useSelection(ids), {
    initialProps: { ids: ['a', 'b'] },
  });
  await act(async () => result.current.start('a'));
  await act(async () => result.current.toggle('b'));
  await rerender({ ids: ['b'] });
  expect([...result.current.selected]).toEqual(['b']);
  await rerender({ ids: [] });
  expect(result.current.active).toBe(false);
});
