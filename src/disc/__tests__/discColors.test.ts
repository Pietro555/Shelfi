import { DISC_COLORS, guessDiscColor } from '../discColors';

test.each([
  ['red vinyl', 'red'],
  ['Clear', 'clear'],
  ['transparent blue vinyl', 'clear'],
  ['marbled LP', 'marbled'],
  ['splatter', 'marbled'],
  ['180g black vinyl', 'black'],
  ['Limited edition, violet vinyl', 'purple'],
  ['2LP, yellow', 'yellow'],
])('„%s” → %s', (text, color) => {
  expect(guessDiscColor(text)).toBe(color);
});

test.each([
  'promo, white label LP',
  'red sleeve edition, 2 discs, includes vinyl poster and more',
  'Red Hot Chili Peppers',
  'The Black Album',
  'remaster',
  'Bluesbreakers vinyl',
  '',
  null,
  undefined,
])('„%s” → brak podpowiedzi', (text) => {
  expect(guessDiscColor(text)).toBeNull();
});

test('lista kolorów: 11 pozycji, czarny pierwszy, polskie nazwy', () => {
  expect(DISC_COLORS.map((c) => c.id)).toEqual([
    'black',
    'white',
    'red',
    'blue',
    'green',
    'yellow',
    'orange',
    'purple',
    'pink',
    'clear',
    'marbled',
  ]);
  expect(DISC_COLORS.find((c) => c.id === 'clear')!.label).toBe('Przezroczysty');
});
