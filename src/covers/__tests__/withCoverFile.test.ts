import { withCoverFile } from '../withCoverFile';

function deps() {
  const saved: string[] = [];
  const removed: (string | null)[] = [];
  return {
    saved,
    removed,
    save: (uri: string) => {
      const path = `file:///covers/${uri.split('/').pop()}`;
      saved.push(path);
      return path;
    },
    remove: (path: string | null) => removed.push(path),
  };
}

test('nowa okładka: kopiuje plik, zapisuje, a po udanym zapisie usuwa starą', () => {
  const d = deps();
  const result = withCoverFile({ current: 'file:///covers/old.jpg', chosen: 'content://pick/new.jpg', ...d }, (path) => {
    expect(d.removed).toEqual([]); // stara okładka istnieje do końca zapisu
    return `zapisano ${path}`;
  });
  expect(result).toBe('zapisano file:///covers/new.jpg');
  expect(d.removed).toEqual(['file:///covers/old.jpg']);
});

test('błąd zapisu: usuwa nową kopię, zostawia starą okładkę i rzuca dalej', () => {
  const d = deps();
  expect(() =>
    withCoverFile({ current: 'file:///covers/old.jpg', chosen: 'content://pick/new.jpg', ...d }, () => {
      throw new Error('brak miejsca');
    }),
  ).toThrow('brak miejsca');
  expect(d.removed).toEqual(['file:///covers/new.jpg']);
});

test('okładka bez zmian: nic nie kopiuje ani nie usuwa', () => {
  const d = deps();
  withCoverFile({ current: 'file:///covers/old.jpg', chosen: 'file:///covers/old.jpg', ...d }, (path) => {
    expect(path).toBe('file:///covers/old.jpg');
  });
  expect(d.saved).toEqual([]);
  expect(d.removed).toEqual([]);
});

test('usunięcie okładki: zapis z null, potem usunięcie starego pliku', () => {
  const d = deps();
  withCoverFile({ current: 'file:///covers/old.jpg', chosen: null, ...d }, (path) => expect(path).toBeNull());
  expect(d.removed).toEqual(['file:///covers/old.jpg']);
});

test('ręczne dodanie (bez starej okładki), błąd zapisu: nie zostaje osierocona kopia', () => {
  const d = deps();
  expect(() =>
    withCoverFile({ current: null, chosen: 'content://pick/a.jpg', ...d }, () => {
      throw new Error('x');
    }),
  ).toThrow('x');
  expect(d.removed).toEqual(['file:///covers/a.jpg']);
});
