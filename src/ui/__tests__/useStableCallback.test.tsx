import { renderHook } from '@testing-library/react-native';

import { useStableCallback } from '../useStableCallback';

test('tożsamość stała między renderami, wywołanie trafia do najnowszej funkcji', async () => {
  const { result, rerender } = await renderHook(({ n }: { n: number }) => useStableCallback((x: number) => x + n), {
    initialProps: { n: 1 },
  });
  const first = result.current;
  expect(first(1)).toBe(2);
  await rerender({ n: 10 });
  expect(result.current).toBe(first);
  expect(first(1)).toBe(11);
});
