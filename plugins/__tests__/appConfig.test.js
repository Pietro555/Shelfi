const appConfig = require('../../app.config');
const { expo } = require('../../app.json');
const { version } = require('../../package.json');

test('wersja z package.json, pakiet bez zmian (inaczej aktualizacja byłaby osobną aplikacją)', () => {
  const config = appConfig({ config: expo });
  expect(config.version).toBe(version);
  expect(config.android.package).toBe('com.pietro555.shelfi');
});

test('żaden plugin nie dodaje uprawnienia do mikrofonu', () => {
  const options = (name) => expo.plugins.find((p) => Array.isArray(p) && p[0] === name)[1];
  expect(options('expo-image-picker').microphonePermission).toBe(false);
  expect(options('expo-camera').recordAudioAndroid).toBe(false);
  expect(options('expo-audio').recordAudioAndroid).toBe(false);
});
