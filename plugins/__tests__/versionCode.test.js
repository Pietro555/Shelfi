const { versionCode } = require('../versionCode');

test('versionCode rośnie z wersją: major*10000 + minor*100 + patch', () => {
  expect(versionCode('1.0.0')).toBe(10000);
  expect(versionCode('2.3.4')).toBe(20304);
  expect(versionCode('1.1.0')).toBeGreaterThan(versionCode('1.0.99'));
});

test.each(['1.2.100', '1.100.0', '1.0', '1.0.0-beta', 'v1.0.0'])('nieobsługiwana wersja %p → błąd', (v) => {
  expect(() => versionCode(v)).toThrow(/wersj/);
});
