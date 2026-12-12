const fs = require('fs');
const path = require('path');

const { addReleaseSigning } = require('../withReleaseSigning');

// Prawdziwy android/app/build.gradle z `expo prebuild` (SDK 58).
const template = fs.readFileSync(path.join(__dirname, 'fixtures/build.gradle'), 'utf8');

/** Treść bloku `name { ... }` znalezionego po `after` (proste dopasowanie nawiasów). */
function block(src, name, after = '') {
  const start = src.indexOf(`${name} {`, after ? src.indexOf(after) : 0);
  let depth = 0;
  for (let i = src.indexOf('{', start); i < src.length; i++) {
    if (src[i] === '{') depth++;
    if (src[i] === '}' && --depth === 0) return src.slice(start, i + 1);
  }
  throw new Error(`brak bloku ${name}`);
}

test('dodaje podpis release ze zmiennych środowiskowych (PKCS12)', () => {
  const signing = block(addReleaseSigning(template), 'signingConfigs');
  expect(signing).toContain("if (System.getenv('SHELFI_KEYSTORE_FILE'))");
  expect(signing).toContain("storeFile file(System.getenv('SHELFI_KEYSTORE_FILE'))");
  expect(signing).toContain("storePassword System.getenv('SHELFI_KEYSTORE_PASSWORD')");
  expect(signing).toContain("keyAlias System.getenv('SHELFI_KEY_ALIAS')");
  expect(signing).toContain("keyPassword System.getenv('SHELFI_KEYSTORE_PASSWORD')");
  expect(signing).toContain("storeType 'pkcs12'");
  expect(signing).toContain("storeFile file('debug.keystore')");
});

test('wydanie podpisuje kluczem release, gdy jest, a inaczej kluczem debug; debug bez zmian', () => {
  const result = addReleaseSigning(template);
  const release = block(result, 'release', 'buildTypes');
  expect(release).toContain(
    "signingConfig System.getenv('SHELFI_KEYSTORE_FILE') ? signingConfigs.release : signingConfigs.debug",
  );
  expect(release).not.toMatch(/signingConfig signingConfigs\.debug\n/);
  expect(block(result, 'debug', 'buildTypes')).toContain('signingConfig signingConfigs.debug');
});

test('ponowne zastosowanie nic nie zmienia', () => {
  const once = addReleaseSigning(template);
  expect(addReleaseSigning(once)).toBe(once);
});

test('nieznany szablon build.gradle → błąd zamiast cichego pominięcia podpisu', () => {
  expect(() => addReleaseSigning('android {}')).toThrow(/withReleaseSigning/);
});
