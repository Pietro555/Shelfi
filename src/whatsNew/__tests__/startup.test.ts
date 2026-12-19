import { createTestDb } from '@/db/testing/testDb';
import { addAlbum } from '@/shelf/repository';
import type { KeyValueStore } from '@/settings/kvStore';

import { hasAlbums, runWhatsNewOnStart, takePendingNotes } from '../startup';
import { WHATS_NEW_KEY } from '../whatsNewState';

function memoryStore(initial: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } {
  const data = { ...initial };
  return { data, getItemSync: (k) => data[k] ?? null, setItemSync: (k, v) => void (data[k] = v) };
}

const seen = (v: string) => ({ [WHATS_NEW_KEY]: JSON.stringify({ version: v }) });
const NOTES = [{ version: '1.4.0', body: '## Nowości\n- x' }];

afterEach(() => takePendingNotes());

test('nowsza wersja – pobiera opisy od widzianej, otwiera ekran i zapamiętuje wersję', async () => {
  const store = memoryStore(seen('1.3.3'));
  const fetchNotes = jest.fn().mockResolvedValue(NOTES);
  const open = jest.fn();
  await runWhatsNewOnStart({ store, currentVersion: '1.4.0', hasCollection: () => true, fetchNotes, open });
  expect(fetchNotes).toHaveBeenCalledWith('1.3.3', '1.4.0');
  expect(open).toHaveBeenCalled();
  expect(takePendingNotes()).toEqual(NOTES);
  expect(takePendingNotes()).toBeNull();
  expect(JSON.parse(store.data[WHATS_NEW_KEY])).toEqual({ version: '1.4.0' });
});

test('brak internetu – bez ekranu, wersja niezapamiętana (kolejny start spróbuje znów)', async () => {
  const store = memoryStore(seen('1.3.3'));
  const open = jest.fn();
  await runWhatsNewOnStart({
    store,
    currentVersion: '1.4.0',
    hasCollection: () => true,
    fetchNotes: jest.fn().mockResolvedValue(null),
    open,
  });
  expect(open).not.toHaveBeenCalled();
  expect(JSON.parse(store.data[WHATS_NEW_KEY]).version).toBe('1.3.3');
});

test('brak opisu na GitHubie – bez ekranu, wersja zapamiętana', async () => {
  const store = memoryStore(seen('1.3.3'));
  const open = jest.fn();
  await runWhatsNewOnStart({
    store,
    currentVersion: '1.4.0',
    hasCollection: () => true,
    fetchNotes: jest.fn().mockResolvedValue([]),
    open,
  });
  expect(open).not.toHaveBeenCalled();
  expect(JSON.parse(store.data[WHATS_NEW_KEY])).toEqual({ version: '1.4.0' });
});

test('ta sama wersja – nie pyta GitHuba', async () => {
  const fetchNotes = jest.fn();
  await runWhatsNewOnStart({
    store: memoryStore(seen('1.4.0')),
    currentVersion: '1.4.0',
    hasCollection: () => true,
    fetchNotes,
    open: jest.fn(),
  });
  expect(fetchNotes).not.toHaveBeenCalled();
});

test('hasAlbums – pusta i niepusta kolekcja', () => {
  const db = createTestDb();
  expect(hasAlbums(db)).toBe(false);
  addAlbum(db, { source: 'MANUAL', title: 'T', artists: [{ artist: { name: 'A' } }], tracks: [] });
  expect(hasAlbums(db)).toBe(true);
});
