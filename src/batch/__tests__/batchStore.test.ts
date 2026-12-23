import type { KeyValueStore } from '@/settings/kvStore';

import { createBatchStore } from '../batchStore';

test('nowy kod trafia na listę jako „szukam”, ten sam kod drugi raz – nie', () => {
  const store = createBatchStore();
  const a = store.add('5099750442227');
  expect(a).toMatchObject({ barcode: '5099750442227', status: 'searching' });
  expect(store.add('5099750442227')).toBeNull();
  expect(store.add(' 5099750442227 ')).toBeNull();
  expect(store.getSnapshot()).toHaveLength(1);
});

test('update, remove, clear i powiadamianie subskrybentów', () => {
  const store = createBatchStore();
  const listener = jest.fn();
  const unsubscribe = store.subscribe(listener);
  const a = store.add('1')!;
  store.add('2');
  store.update(a.id, { status: 'none' });
  expect(store.getSnapshot()[0].status).toBe('none');
  store.remove(a.id);
  expect(store.getSnapshot().map((i) => i.barcode)).toEqual(['2']);
  store.clear();
  expect(store.getSnapshot()).toEqual([]);
  expect(listener).toHaveBeenCalledTimes(5);
  unsubscribe();
  store.add('3');
  expect(listener).toHaveBeenCalledTimes(5);
});

test('snapshot jest niezmienny między zmianami (dla useSyncExternalStore)', () => {
  const store = createBatchStore();
  const before = store.getSnapshot();
  expect(store.getSnapshot()).toBe(before);
  store.add('1');
  expect(store.getSnapshot()).not.toBe(before);
});

test('usunięty kod można zeskanować ponownie', () => {
  const store = createBatchStore();
  const a = store.add('1')!;
  store.remove(a.id);
  expect(store.add('1')).not.toBeNull();
});

test('update nieistniejącej pozycji (np. po wyczyszczeniu listy) nic nie robi', () => {
  const store = createBatchStore();
  const listener = jest.fn();
  store.subscribe(listener);
  store.update('nie-ma', { status: 'none' });
  expect(listener).not.toHaveBeenCalled();
});

describe('lista przetrwa zamknięcie aplikacji', () => {
  function memoryStore(): KeyValueStore & { data: Record<string, string> } {
    const data: Record<string, string> = {};
    return { data, getItemSync: (k) => data[k] ?? null, setItemSync: (k, v) => void (data[k] = v) };
  }
  const candidate = { mbid: 'm', title: 'T' } as never;

  test('nowy magazyn wczytuje zapisane pozycje; nowe id nie powtarzają starych', () => {
    const kv = memoryStore();
    const first = createBatchStore(kv);
    first.add('1');
    const b = first.add('2')!;
    first.set(b.id, { status: 'found', candidate });
    const second = createBatchStore(kv);
    expect(second.getSnapshot()).toEqual(first.getSnapshot());
    const c = second.add('3')!;
    expect(new Set(second.getSnapshot().map((i) => i.id)).size).toBe(3);
    expect(c.barcode).toBe('3');
  });

  test('przerwane dodawanie wraca do „znaleziono”, a dodane płyty znikają z listy', () => {
    const kv = memoryStore();
    const first = createBatchStore(kv);
    const a = first.add('1')!;
    const b = first.add('2')!;
    first.set(a.id, { status: 'added', albumId: 'x' });
    first.set(b.id, { status: 'adding', candidate });
    expect(createBatchStore(kv).getSnapshot()).toEqual([{ id: b.id, barcode: '2', status: 'found', candidate }]);
  });

  test('wyczyszczona lista nie wraca', () => {
    const kv = memoryStore();
    const first = createBatchStore(kv);
    first.add('1');
    first.clear();
    expect(createBatchStore(kv).getSnapshot()).toEqual([]);
  });

  test('uszkodzony zapis i błąd magazynu nie wywracają listy', () => {
    const kv = memoryStore();
    createBatchStore(kv).add('1');
    const key = Object.keys(kv.data)[0];
    for (const bad of ['{', 'null', '[1,{"id":"1"},{"id":"2","barcode":"9","status":"cos"}]']) {
      kv.data[key] = bad;
      expect(createBatchStore(kv).getSnapshot()).toEqual([]);
    }
    const broken: KeyValueStore = {
      getItemSync: () => {
        throw new Error('x');
      },
      setItemSync: () => {
        throw new Error('pełny dysk');
      },
    };
    const store = createBatchStore(broken);
    store.add('1');
    expect(store.getSnapshot()).toHaveLength(1);
  });
});
