const appConfig = require('../../app.config');
const { expo } = require('../../app.json');

const build = (variant) => {
  if (variant === undefined) delete process.env.SHELFI_VARIANT;
  else process.env.SHELFI_VARIANT = variant;
  return appConfig({ config: expo });
};

const original = process.env.SHELFI_VARIANT;
afterEach(() => {
  if (original === undefined) delete process.env.SHELFI_VARIANT;
  else process.env.SHELFI_VARIANT = original;
});

test.each([undefined, ''])('bez wariantu (%p) – zwykła aplikacja', (variant) => {
  const config = build(variant);
  expect(config.name).toBe('Shelfi');
  expect(config.scheme).toBe('shelfi');
  expect(config.android.package).toBe('com.pietro555.shelfi');
  expect(config.extra?.testVariant).toBeUndefined();
});

test('wariant testowy – osobna aplikacja, reszta jak w wydaniu', () => {
  const release = build(undefined);
  const config = build('test');
  expect(config).toEqual({
    ...release,
    name: 'Shelfi Test',
    scheme: 'shelfi-test',
    android: { ...release.android, package: 'com.pietro555.shelfi.test' },
    extra: { ...release.extra, testVariant: true },
  });
});

test('nieznany wariant → błąd zamiast zwykłej aplikacji', () => {
  expect(() => build('tset')).toThrow(/SHELFI_VARIANT/);
});

test('żaden plugin nie dodaje uprawnienia do mikrofonu', () => {
  const options = (name) => expo.plugins.find((p) => Array.isArray(p) && p[0] === name)[1];
  expect(options('expo-image-picker').microphonePermission).toBe(false);
  expect(options('expo-camera').recordAudioAndroid).toBe(false);
  expect(options('expo-audio').recordAudioAndroid).toBe(false);
});
