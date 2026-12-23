import { deleteCoverFile } from '@/covers/coverFiles';
import { createTestDb } from '@/db/testing/testDb';
import type { ShelfDb } from '@/db/types';

import {
  deleteWithUndo,
  finishPendingDelete,
  onDeleteUndone,
  pendingDelete,
  UNDO_DELETE_MS,
  undoPendingDelete,
  withoutPendingFiles,
} from '../pendingDelete';
import { addAlbum, listShelf } from '../repository';

jest.mock('@/covers/coverFiles', () => ({ deleteCoverFile: jest.fn() }));
const deleted = () => (deleteCoverFile as jest.Mock).mock.calls.map(([path]) => path).sort();

const add = (title: string, coverPath: string) =>
  addAlbum(db, {
    source: 'MANUAL',
    title,
    coverPath,
    discImagePath: `${coverPath}-plyta`,
    artists: [{ artist: { name: `Artysta ${title}`, imagePath: `${coverPath}-artysta` } }],
    tracks: [],
  });

let db: ShelfDb;
beforeEach(() => {
  jest.useFakeTimers();
  db = createTestDb();
});
afterEach(() => {
  finishPendingDelete();
  (deleteCoverFile as jest.Mock).mockClear();
  jest.useRealTimers();
});

test('płyta znika od razu, a jej obrazy dopiero po upływie czasu na cofnięcie', () => {
  const id = add('A', 'file:///a');
  deleteWithUndo(db, [id]);
  expect(listShelf(db)).toHaveLength(0);
  expect(pendingDelete()).toMatchObject({ count: 1, title: 'A' });
  jest.advanceTimersByTime(UNDO_DELETE_MS - 1);
  expect(deleted()).toEqual([]);
  jest.advanceTimersByTime(1);
  expect(deleted()).toEqual(['file:///a', 'file:///a-artysta', 'file:///a-plyta']);
  expect(pendingDelete()).toBeNull();
});

test('cofnięcie przywraca płytę, powiadamia ekrany i nie kasuje żadnego obrazu', () => {
  const id = add('A', 'file:///a');
  const undone = jest.fn();
  const off = onDeleteUndone(undone);
  deleteWithUndo(db, [id]);
  undoPendingDelete();
  off();
  expect(listShelf(db)).toMatchObject([{ id, coverPath: 'file:///a' }]);
  expect(undone).toHaveBeenCalledTimes(1);
  expect(pendingDelete()).toBeNull();
  jest.advanceTimersByTime(UNDO_DELETE_MS * 2);
  expect(deleted()).toEqual([]);
});

test('kolejne usunięcie kończy poprzednie i liczy czas od nowa', () => {
  const a = add('A', 'file:///a');
  const b = add('B', 'file:///b');
  deleteWithUndo(db, [a]);
  jest.advanceTimersByTime(UNDO_DELETE_MS - 1000);
  deleteWithUndo(db, [b]);
  expect(deleted()).toEqual(['file:///a', 'file:///a-artysta', 'file:///a-plyta']);
  jest.advanceTimersByTime(UNDO_DELETE_MS - 1000);
  undoPendingDelete();
  expect(listShelf(db).map((x) => x.title)).toEqual(['B']);
});

test('obraz używany przez inną płytę zostaje', () => {
  const a = add('A', 'file:///wspolna');
  add('B', 'file:///wspolna');
  deleteWithUndo(db, [a]);
  jest.advanceTimersByTime(UNDO_DELETE_MS);
  expect(deleted()).toEqual([]);
});

test('sprzątanie nieużywanych obrazów pomija pliki czekające na cofnięcie', () => {
  const id = add('A', 'file:///covers/a.jpg');
  const files = [{ uri: 'file:///inny/zapis/a.jpg' }, { uri: 'file:///covers/stary.jpg' }];
  deleteWithUndo(db, [id]);
  expect(withoutPendingFiles(files)).toEqual([files[1]]);
  finishPendingDelete();
  expect(withoutPendingFiles(files)).toEqual(files);
});

test('usunięcie płyt, których już nie ma, niczego nie proponuje', () => {
  deleteWithUndo(db, ['brak']);
  expect(pendingDelete()).toBeNull();
});
