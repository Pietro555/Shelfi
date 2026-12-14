import { formatFromMedia } from '../mapRelease';
import { CD_FORMATS, formatClause, VINYL_FORMATS } from '../formatQuery';

const phrase = (f: string) => `"${f.replace(/"/g, '\\"')}"`;
const any = (list: readonly string[]) => list.map(phrase).join(' OR ');

test('listy nazw nośników są zgodne z regułą zapisu na półkę (formatFromMedia)', () => {
  for (const f of CD_FORMATS) expect([f, formatFromMedia([{ format: f }])]).toEqual([f, 'CD']);
  for (const f of VINYL_FORMATS) expect([f, formatFromMedia([{ format: f }])]).toEqual([f, 'VINYL']);
});

test('wszystkie nośniki albo brak wyboru: bez warunku', () => {
  expect(formatClause(['CD', 'VINYL', 'OTHER'])).toBeNull();
  expect(formatClause([])).toBeNull();
});

test('tylko winyle, tylko CD, CD i winyle: lista dozwolonych nazw', () => {
  expect(formatClause(['VINYL'])).toBe(`format:(${any(VINYL_FORMATS)})`);
  expect(formatClause(['CD'])).toBe(`format:(${any(CD_FORMATS)})`);
  expect(formatClause(['CD', 'VINYL'])).toBe(`format:(${any([...CD_FORMATS, ...VINYL_FORMATS])})`);
});

test('Inne: wykluczenie CD i winyli', () => {
  expect(formatClause(['OTHER'])).toBe(`NOT format:(${any([...CD_FORMATS, ...VINYL_FORMATS])})`);
  expect(formatClause(['VINYL', 'OTHER'])).toBe(`NOT format:(${any(CD_FORMATS)})`);
});

test('cudzysłów cala jest escapowany', () => {
  expect(formatClause(['VINYL'])).toContain('"12\\" Vinyl"');
});
