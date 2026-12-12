/**
 * Kod wersji Androida z wersji `X.Y.Z`: X*10000 + Y*100 + Z. Rośnie z każdą wersją, więc aktualizacja
 * instaluje się na poprzednią. Y i Z muszą być < 100, inaczej kody mogłyby się powtórzyć.
 */
function versionCode(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!m) {
    throw new Error(`Nieobsługiwana wersja "${version}" – wymagany format X.Y.Z (np. 1.2.3).`);
  }
  const [major, minor, patch] = m.slice(1).map(Number);
  if (minor > 99 || patch > 99) {
    throw new Error(`Nieobsługiwana wersja "${version}" – druga i trzecia liczba muszą być mniejsze od 100.`);
  }
  return major * 10000 + minor * 100 + patch;
}

module.exports = { versionCode };
