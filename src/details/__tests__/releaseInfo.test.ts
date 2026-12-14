import { countryCode, countryName, releaseInfoLine, totalDuration } from '../releaseInfo';

describe('countryName', () => {
  test('kody MusicBrainz → nazwa po polsku, także Europa i Świat', () => {
    expect(countryName('PL')).toBe('Polska');
    expect(countryName('GB')).toBe('Wielka Brytania');
    expect(countryName('XE')).toBe('Europa');
    expect(countryName('XW')).toBe('Cały świat');
  });

  test('nieznany kod i tekst wpisany ręcznie zostają bez zmian; pusty → null', () => {
    expect(countryName('ZZ')).toBe('ZZ');
    expect(countryName('Czechosłowacja')).toBe('Czechosłowacja');
    expect(countryName('')).toBeNull();
    expect(countryName(null)).toBeNull();
    expect(countryName('  ')).toBeNull();
  });
});

describe('totalDuration', () => {
  const t = (lengthMs: number | null) => ({ lengthMs });

  test('wszystkie utwory z czasem → m:ss, ponad godzinę → g:mm:ss', () => {
    expect(totalDuration([t(259000), t(182000)])).toBe('7:21');
    expect(totalDuration([t(3600000), t(65000)])).toBe('1:01:05');
  });

  test('części brakuje → „ok. N min” z sumy znanych; żadnego → null', () => {
    expect(totalDuration([t(259000), t(null), t(182000)])).toBe('ok. 7 min');
    expect(totalDuration([t(null)])).toBeNull();
    expect(totalDuration([])).toBeNull();
  });
});

describe('releaseInfoLine', () => {
  test('numer katalogowy i kraj; brakujące pomija', () => {
    expect(releaseInfoLine({ catalogNumber: 'PCS 7088', country: 'GB' })).toBe('Nr kat. PCS 7088 · Wielka Brytania');
    expect(releaseInfoLine({ catalogNumber: '', country: 'XE' })).toBe('Europa');
    expect(releaseInfoLine({ catalogNumber: 'A1', country: null })).toBe('Nr kat. A1');
    expect(releaseInfoLine({ catalogNumber: null, country: '' })).toBe('');
  });
});

describe('countryCode', () => {
  test('nazwa znanego kraju → kod MB (bez wielkości liter), inny tekst bez zmian', () => {
    expect(countryCode('Polska')).toBe('PL');
    expect(countryCode(' europa ')).toBe('XE');
    expect(countryCode('Atlantyda')).toBe('Atlantyda');
    expect(countryCode('')).toBe('');
  });
});
