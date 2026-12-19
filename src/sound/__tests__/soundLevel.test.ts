import { act, renderHook } from '@testing-library/react-native';

import type { KeyValueStore } from '@/settings/kvStore';

import { currentSoundLevel, useSoundLevel } from '../soundLevel';

function memoryStore(initial: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItemSync: (k) => data[k] ?? null,
    setItemSync: (k, v) => void (data[k] = v),
  };
}

test('domyślnie „Tylko skaner”', async () => {
  const { result } = await renderHook(() => useSoundLevel(memoryStore()));
  expect(result.current[0]).toBe('scanner');
});

test('zmiana zapisuje wybór i od razu obowiązuje przy odtwarzaniu', async () => {
  const store = memoryStore({ 'shelfi.sounds': 'off' });
  const { result } = await renderHook(() => useSoundLevel(store));
  expect(result.current[0]).toBe('off');
  await act(() => result.current[1]('all'));
  expect(result.current[0]).toBe('all');
  expect(store.data['shelfi.sounds']).toBe('all');
  expect(currentSoundLevel(store)).toBe('all');
});
