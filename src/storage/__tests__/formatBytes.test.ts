import { formatBytes } from '../formatBytes';

test.each([
  [0, '0 B'],
  [512, '512 B'],
  [348_160, '340 KB'],
  [1_258_291, '1,2 MB'],
  [10 * 1024 * 1024, '10,0 MB'],
  [2.5 * 1024 ** 3, '2,5 GB'],
])('%d → %s', (n, text) => {
  expect(formatBytes(n)).toBe(text);
});
