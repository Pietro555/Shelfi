/**
 * Normalizuje kod kreskowy płyty (EAN-13 / UPC-A) do listy kandydatów do wyszukania.
 *
 * Skanery często zwracają UPC-A (12 cyfr) jako EAN-13 z wiodącym zerem i odwrotnie,
 * a MusicBrainz przechowuje kod w jednej z tych postaci, więc zwracamy oba warianty.
 *
 * @returns lista kandydatów (pierwszy to oczyszczony kod) albo `null`, gdy kod jest nieprawidłowy.
 */
export function normalizeBarcode(raw: string): string[] | null {
  const code = raw.replace(/[\s-]/g, '');
  if (!/^\d{12,13}$/.test(code) || !hasValidCheckDigit(code)) {
    return null;
  }
  if (code.length === 12) {
    return [code, `0${code}`];
  }
  if (code.startsWith('0')) {
    return [code, code.slice(1)];
  }
  return [code];
}

/** Cyfra kontrolna GTIN: wagi 3 i 1 naprzemiennie, licząc od prawej (bez cyfry kontrolnej). */
function hasValidCheckDigit(code: string): boolean {
  const digits = code.split('').map(Number);
  const check = digits.pop();
  const sum = digits
    .reverse()
    .reduce((acc, digit, i) => acc + digit * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}
