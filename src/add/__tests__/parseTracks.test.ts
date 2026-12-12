import { parseTracks } from '../parseTracks';

test('parseTracks pomija puste linie i numeruje', () => {
  expect(parseTracks('Intro\n\n  Druga  \n')).toEqual([
    { position: 1, title: 'Intro', lengthMs: null },
    { position: 2, title: 'Druga', lengthMs: null },
  ]);
});

test('parseTracks czyta czas m:ss z końca linii', () => {
  expect(parseTracks('Intro 3:05\nOutro 12:00\nBez czasu 3:5')).toEqual([
    { position: 1, title: 'Intro', lengthMs: 185000 },
    { position: 2, title: 'Outro', lengthMs: 720000 },
    { position: 3, title: 'Bez czasu 3:5', lengthMs: null },
  ]);
});
