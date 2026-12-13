import { isNewerVersion, parseVersion } from '../version';

test('parseVersion przyjmuje X.Y.Z z opcjonalnym v', () => {
  expect(parseVersion('v1.2.3')).toEqual([1, 2, 3]);
  expect(parseVersion('10.0.1')).toEqual([10, 0, 1]);
  expect(parseVersion('1.2')).toBeNull();
  expect(parseVersion('abc')).toBeNull();
  expect(parseVersion('1.2.3-beta')).toBeNull();
});

test('isNewerVersion porównuje liczbowo', () => {
  expect(isNewerVersion('v1.10.0', '1.9.0')).toBe(true);
  expect(isNewerVersion('1.2.1', '1.2.0')).toBe(true);
  expect(isNewerVersion('2.0.0', '1.99.99')).toBe(true);
  expect(isNewerVersion('1.2.0', '1.2.0')).toBe(false);
  expect(isNewerVersion('1.1.9', '1.2.0')).toBe(false);
  expect(isNewerVersion('x', '1.0.0')).toBe(false);
  expect(isNewerVersion('1.0.0', 'x')).toBe(false);
});
