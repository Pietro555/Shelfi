// Rozszerza app.json: wersja z package.json (jedno źródło prawdy), versionCode dla Androida
// i wariant testowy „Shelfi Test” (SHELFI_VARIANT=test), który instaluje się obok zwykłej aplikacji.
const { version } = require('./package.json');
const { versionCode } = require('./plugins/versionCode');

function withVariant(config) {
  const variant = process.env.SHELFI_VARIANT;
  if (!variant) return config;
  if (variant !== 'test') {
    throw new Error(`Nieznany SHELFI_VARIANT "${variant}" – dozwolone: "test" albo brak zmiennej.`);
  }
  return {
    ...config,
    name: `${config.name} Test`,
    scheme: `${config.scheme}-test`,
    android: { ...config.android, package: `${config.android.package}.test` },
    extra: { ...config.extra, testVariant: true },
  };
}

module.exports = ({ config }) =>
  withVariant({
    ...config,
    version,
    android: { ...config.android, versionCode: versionCode(version) },
    plugins: [...(config.plugins ?? []), './plugins/withReleaseSigning'],
  });
