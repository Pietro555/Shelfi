// Rozszerza app.json: wersja z package.json (jedno źródło prawdy) i versionCode dla Androida.
const { version } = require('./package.json');
const { versionCode } = require('./plugins/versionCode');

module.exports = ({ config }) => ({
  ...config,
  version,
  android: { ...config.android, versionCode: versionCode(version) },
  plugins: [...(config.plugins ?? []), './plugins/withReleaseSigning'],
});
