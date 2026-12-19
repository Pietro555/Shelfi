import { matchTracks } from '../matchTracks';

const dz = (title: string, preview: string | null = `u:${title}`) => ({ title, preview });

test('dopasowanie po tytule, bez dopisków w nawiasach, wielkości liter i polskich znaków', () => {
  const shelf = [{ title: 'One More Time' }, { title: 'Aerodynamic' }, { title: 'Źródło' }];
  const deezer = [dz('Zrodlo (2021 Remaster)'), dz('one more time'), dz('Aerodynamic - Remastered')];
  expect(matchTracks(shelf, deezer)).toEqual([
    'u:one more time',
    'u:Aerodynamic - Remastered',
    'u:Zrodlo (2021 Remaster)',
  ]);
});

test('ta sama liczba utworów – niedopasowane tytuły bierze według kolejności', () => {
  const shelf = [{ title: 'Intro' }, { title: 'Utwór drugi' }];
  const deezer = [dz('Intro'), dz('Track 2')];
  expect(matchTracks(shelf, deezer)).toEqual(['u:Intro', 'u:Track 2']);
});

test('inna liczba utworów – bez zgadywania; brak fragmentu = null', () => {
  const shelf = [{ title: 'A' }, { title: 'B' }, { title: 'C' }];
  const deezer = [dz('A', null), dz('X')];
  expect(matchTracks(shelf, deezer)).toEqual([null, null, null]);
});

test('powtórzony tytuł dopasowuje kolejne wystąpienia', () => {
  const shelf = [{ title: 'Interlude' }, { title: 'Song' }, { title: 'Interlude' }];
  const deezer = [dz('Interlude', 'a'), dz('Song'), dz('Interlude', 'b'), dz('Bonus')];
  expect(matchTracks(shelf, deezer)).toEqual(['a', 'u:Song', 'b']);
});
