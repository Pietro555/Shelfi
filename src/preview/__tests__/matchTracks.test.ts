import { matchTracks, titleKey } from '../matchTracks';

const dz = (title: string, preview: string | null = `u:${title}`, durationSec: number | null = null) => ({
  title,
  preview,
  durationSec,
});

test('dopasowanie po tytule, bez dopisków w nawiasach, wielkości liter, apostrofów i polskich znaków', () => {
  const shelf = [{ title: 'One More Time' }, { title: 'I’m a Mess' }, { title: 'Źródło' }];
  const deezer = [dz('Zrodlo (2021 Remaster)'), dz('one more time'), dz("I'm A Mess - Remastered")];
  expect(matchTracks(shelf, deezer)).toEqual([
    'u:one more time',
    "u:I'm A Mess - Remastered",
    'u:Zrodlo (2021 Remaster)',
  ]);
});

test('ta sama liczba utworów: niedopasowany tytuł bierze z tej samej pozycji tylko przy prawie równym czasie', () => {
  const shelf = [
    { title: 'Intro', lengthMs: 60000 },
    { title: 'Utwór drugi', lengthMs: 200000 },
    { title: 'Utwór trzeci', lengthMs: 180000 },
  ];
  const deezer = [dz('Intro', 'a', 60), dz('Track 2', 'b', 201), dz('Track 3', 'c', 240)];
  expect(matchTracks(shelf, deezer)).toEqual(['a', 'b', null]);
});

test('bez czasów albo przy innej liczbie utworów – bez zgadywania po pozycji; brak fragmentu = null', () => {
  expect(matchTracks([{ title: 'Intro' }, { title: 'Drugi' }], [dz('Intro'), dz('Track 2')])).toEqual([
    'u:Intro',
    null,
  ]);
  expect(matchTracks([{ title: 'A' }, { title: 'B' }, { title: 'C' }], [dz('A', null), dz('X')])).toEqual([
    null,
    null,
    null,
  ]);
});

test('ten sam tytuł, ale zupełnie inny czas (inna piosenka o tej samej nazwie) – bez fragmentu', () => {
  const shelf = [{ title: 'Intro', lengthMs: 60000 }];
  expect(matchTracks(shelf, [dz('Intro', 'a', 300)])).toEqual([null]);
  // Drobna różnica (inny miks, wyciszenie) jest dopuszczalna.
  expect(matchTracks(shelf, [dz('Intro', 'a', 75)])).toEqual(['a']);
});

test('powtórzony tytuł dopasowuje kolejne wystąpienia', () => {
  const shelf = [{ title: 'Interlude' }, { title: 'Song' }, { title: 'Interlude' }];
  const deezer = [dz('Interlude', 'a'), dz('Song'), dz('Interlude', 'b'), dz('Bonus')];
  expect(matchTracks(shelf, deezer)).toEqual(['a', 'u:Song', 'b']);
});

test('klucz tytułu: znak mnożenia jak litera x, same symbole zostają, dopiski wydania znikają', () => {
  expect(titleKey('×')).toBe('x');
  expect(titleKey('x (Deluxe Edition)')).toBe('x');
  expect(titleKey('÷')).toBe('÷');
  expect(titleKey('÷ (Deluxe)')).toBe('÷');
  expect(titleKey('Abbey Road - 2019 Mix')).toBe('abbey road');
});

test('klucz tytułu: minus „−” i pauzy jak zwykły łącznik', () => {
  expect(titleKey('−')).toBe(titleKey('-'));
  expect(titleKey('Song – Live')).toBe('song');
});
