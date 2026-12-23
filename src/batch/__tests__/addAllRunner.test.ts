import type { NewAlbum } from '@/shelf/types';

import type { AddFoundDeps } from '../addFound';
import { createAddAllRunner } from '../addAllRunner';
import { createBatchStore } from '../batchStore';

function setup() {
  const store = createBatchStore();
  for (const code of ['1', '2']) {
    const item = store.add(code)!;
    store.set(item.id, { status: 'found', candidate: { mbid: `m${code}`, title: 'T' } as never });
  }
  const added: string[] = [];
  const deps: AddFoundDeps = {
    loadRelease: async (mbid) => ({ mbid, title: 'T', source: 'musicbrainz', artists: [] }) as unknown as NewAlbum,
    loadCover: async () => {},
    addAlbum: (a) => {
      added.push(a.mbid!);
      return `id-${a.mbid}`;
    },
    deleteFile: () => {},
    queueExtras: () => {},
  };
  return { store, deps, added };
}

test('drugie uruchomienie w trakcie nic nie robi – każda płyta dodana raz', async () => {
  const { store, deps, added } = setup();
  const runner = createAddAllRunner();
  const a = runner.start(store, deps);
  const b = runner.start(store, deps);
  await Promise.all([a, b]);
  expect(added).toEqual(['m1', 'm2']);
  expect(store.getSnapshot().every((i) => i.status === 'added')).toBe(true);
});

test('postęp widać w trakcie i znika po zakończeniu', async () => {
  const { store, deps } = setup();
  const runner = createAddAllRunner();
  const seen: (string | null)[] = [];
  runner.subscribe(() => {
    const p = runner.getSnapshot();
    seen.push(p ? `${p.done}/${p.total}` : null);
  });
  await runner.start(store, deps);
  expect(seen).toEqual(['0/2', '1/2', '2/2', null]);
  expect(runner.getSnapshot()).toBeNull();
});
