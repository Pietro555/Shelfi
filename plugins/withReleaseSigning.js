const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = 'SHELFI_KEYSTORE_FILE';

const RELEASE_SIGNING = `
        if (System.getenv('SHELFI_KEYSTORE_FILE')) {
            release {
                storeFile file(System.getenv('SHELFI_KEYSTORE_FILE'))
                storePassword System.getenv('SHELFI_KEYSTORE_PASSWORD')
                keyAlias System.getenv('SHELFI_KEY_ALIAS')
                keyPassword System.getenv('SHELFI_KEYSTORE_PASSWORD')
                storeType 'pkcs12'
            }
        }`;

const DEBUG_SIGNING_END = "            keyPassword 'android'\n        }\n";
const RELEASE_USES = "signingConfig System.getenv('SHELFI_KEYSTORE_FILE') ? signingConfigs.release : signingConfigs.debug";

function fail(what) {
  throw new Error(`withReleaseSigning: nie znaleziono ${what} w android/app/build.gradle (zmienił się szablon Expo?).`);
}

/**
 * Dopisuje podpis wydania kluczem z sekretów CI (zmienne SHELFI_*). Bez zmiennych wydanie dalej podpisuje się
 * kluczem debug, więc lokalne budowanie i PR-y działają bez klucza.
 */
function addReleaseSigning(gradle) {
  if (gradle.includes(MARKER)) {
    return gradle;
  }
  const debugEnd = gradle.indexOf(DEBUG_SIGNING_END, gradle.indexOf('signingConfigs {'));
  if (gradle.indexOf('signingConfigs {') < 0 || debugEnd < 0) fail('bloku signingConfigs.debug');
  const insertAt = debugEnd + DEBUG_SIGNING_END.length - 1;
  let result = gradle.slice(0, insertAt) + RELEASE_SIGNING + gradle.slice(insertAt);

  const buildTypes = result.indexOf('buildTypes {');
  const release = buildTypes < 0 ? -1 : result.indexOf('release {', buildTypes);
  const uses = release < 0 ? -1 : result.indexOf('signingConfig signingConfigs.debug', release);
  if (uses < 0 || result.slice(release, uses).includes('}')) fail('signingConfig w buildTypes.release');
  result = result.slice(0, uses) + RELEASE_USES + result.slice(uses + 'signingConfig signingConfigs.debug'.length);
  return result;
}

const withReleaseSigning = (config) =>
  withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') fail('build.gradle w Groovy');
    cfg.modResults.contents = addReleaseSigning(cfg.modResults.contents);
    return cfg;
  });

module.exports = withReleaseSigning;
module.exports.addReleaseSigning = addReleaseSigning;
