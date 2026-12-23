import { DuplicateAlbumError, type NewAlbum } from '@/shelf/types';

import { addFoundItems, type AddFoundDeps } from '../addFound';
import { createBatchStore } from '../batchStore';

const album = (mbid: string): NewAlbum =>
  ({ mbid, title: `T-${mbid}`, artistCredit: 'A', artists: [], tracks: [] }) as unknown as NewAlbum;
const candidate = (mbid: string) => ({ mbid, title: `T-${mbid}` }) as never;

function setup(codes: string[]) {
  const store = createBatchStore();
  for (const code of codes) {
    const item = store.add(code)!;
    store.set(item.id, { status: 'found', candidate: candidate(`m${code}`) });
  }
  const deleted: string[] = [];
  const added: NewAlbum[] = [];
  const queued: string[] = [];
  const deps: AddFoundDeps = {
    loadRelease: async (mbid) => album(mbid),
    loadCover: async (_a, on) => {
      on.file(`/f/${_a.mbid}.jpg`);
      on.patch({ kind: 'cover', path: `/f/${_a.mbid}.jpg` });
    },
    addAlbum: (a) => {
      added.push(a);
      return `id-${a.mbid}`;
    },
    deleteFile: (p) => deleted.push(p),
    queueExtras: (id) => queued.push(id),
  };
  return { store, deps, deleted, added, queued };
}

describe('addFoundItems', () => {
  it('dodana płyta trafia do kolejki uzupełniania w tle, a duplikat i błąd nie', async () => {
    const { store, deps, queued } = setup(['1', '2', '3']);
    const addOk = deps.addAlbum;
    deps.addAlbum = (a) => {
      if (a.mbid === 'm1') throw new DuplicateAlbumError('old');
      if (a.mbid === 'm2') throw new Error('dysk pełny');
      return addOk(a);
    };
    await addFoundItems(store, deps, () => {});
    expect(queued).toEqual(['id-m3']);
  });

  it('kod z listy zapisuje się przy wydaniu bez własnego kodu (wybranym po tytule)', async () => {
    const { store, deps, added } = setup(['5901234123457']);
    await addFoundItems(store, deps, () => {});
    expect(added[0].barcode).toBe('5901234123457');
  });

  it('własny kod wydania ma pierwszeństwo', async () => {
    const { store, deps, added } = setup(['5901234123457']);
    deps.loadRelease = async (mbid) => ({ ...album(mbid), barcode: '111' });
    await addFoundItems(store, deps, () => {});
    expect(added[0].barcode).toBe('111');
  });

  it('dodaje znalezione po kolei z okładką i raportuje postęp', async () => {
    const { store, deps, added } = setup(['1', '2']);
    const progress: [number, number][] = [];
    await addFoundItems(store, deps, (d, t) => progress.push([d, t]));
    expect(added.map((a) => a.coverPath)).toEqual(['/f/m1.jpg', '/f/m2.jpg']);
    expect(store.getSnapshot().map((i) => [i.status, i.albumId])).toEqual([
      ['added', 'id-m1'],
      ['added', 'id-m2'],
    ]);
    expect(progress).toEqual([
      [0, 2],
      [1, 2],
      [2, 2],
    ]);
  });

  it('pomija pozycje bez statusu „znaleziono”', async () => {
    const { store, deps, added } = setup(['1']);
    store.add('9');
    await addFoundItems(store, deps, () => {});
    expect(added).toHaveLength(1);
    expect(store.getSnapshot()[1].status).toBe('searching');
  });

  it('duplikat: status „na półce” i skasowane pliki', async () => {
    const { store, deps, deleted } = setup(['1']);
    deps.addAlbum = () => {
      throw new DuplicateAlbumError('old');
    };
    await addFoundItems(store, deps, () => {});
    expect(store.getSnapshot()[0]).toMatchObject({ status: 'onShelf', albumId: 'old' });
    expect(deleted).toEqual(['/f/m1.jpg']);
  });

  it('błąd: status „błąd” z komunikatem, pliki skasowane, kolejne płyty dalej dodawane', async () => {
    const { store, deps, deleted, added } = setup(['1', '2']);
    const addOk = deps.addAlbum;
    deps.addAlbum = (a) => {
      if (a.mbid === 'm1') throw new Error('dysk pełny');
      return addOk(a);
    };
    await addFoundItems(store, deps, () => {});
    expect(store.getSnapshot()[0]).toMatchObject({ status: 'error', error: 'dysk pełny' });
    expect(deleted).toEqual(['/f/m1.jpg']);
    expect(added.map((a) => a.mbid)).toEqual(['m2']);
  });

  it('błąd pobrania wydania: status „błąd”, bez dodatków', async () => {
    const { store, deps } = setup(['1']);
    deps.loadRelease = async () => {
      throw new Error('brak sieci');
    };
    await addFoundItems(store, deps, () => {});
    expect(store.getSnapshot()[0]).toMatchObject({ status: 'error', error: 'brak sieci' });
  });

  it('przerwanie: nie zaczyna kolejnej płyty', async () => {
    const { store, deps, added } = setup(['1', '2']);
    let cancel = false;
    const addOk = deps.addAlbum;
    deps.addAlbum = (a) => {
      cancel = true;
      return addOk(a);
    };
    await addFoundItems(
      store,
      deps,
      () => {},
      () => cancel,
    );
    expect(added).toHaveLength(1);
    expect(store.getSnapshot()[1].status).toBe('found');
  });

  it('pozycja usunięta w trakcie: płyta dodana, bez błędu', async () => {
    const { store, deps, added } = setup(['1']);
    const id = store.getSnapshot()[0].id;
    deps.loadRelease = async (mbid) => {
      store.remove(id);
      return album(mbid);
    };
    await addFoundItems(store, deps, () => {});
    expect(added).toHaveLength(1);
    expect(store.getSnapshot()).toHaveLength(0);
  });
});

describe('addFoundItems – stan pozycji', () => {
  it('pomija pozycję, której stan zmienił się po starcie (np. dodaje ją już inna pętla)', async () => {
    const { store, deps, added } = setup(['1', '2']);
    const second = store.getSnapshot()[1].id;
    const load = deps.loadRelease;
    deps.loadRelease = async (mbid) => {
      if (mbid === 'm1') store.update(second, { status: 'adding' });
      return load(mbid);
    };
    await addFoundItems(store, deps, () => {});
    expect(added.map((a) => a.mbid)).toEqual(['m1']);
  });
});
