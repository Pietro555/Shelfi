import { NetworkError } from '@/musicbrainz/client';
import type { ReleaseCandidate } from '@/musicbrainz/types';

import { createBatchStore } from '../batchStore';
import { resolveBarcode, resumeSearches, searchItem } from '../resolveItem';

const cand = (mbid: string, formats = ['CD']): ReleaseCandidate => ({
  mbid,
  releaseGroupMbid: null,
  title: `T-${mbid}`,
  artistCredit: 'A',
  year: null,
  country: null,
  label: null,
  barcode: null,
  formats,
  trackCount: 1,
  thumbnailUrl: '',
});

const noShelf = () => null;

test('płyta już na półce – bez zapytania do sieci', async () => {
  const search = jest.fn();
  const r = await resolveBarcode('1', { findOnShelf: () => ({ id: 'x', title: 'Abbey', artistCredit: 'B' }), search });
  expect(r).toEqual({ status: 'onShelf', albumId: 'x', title: 'Abbey', artistCredit: 'B' });
  expect(search).not.toHaveBeenCalled();
});

test('jeden wynik – znaleziona; kilka – lista (CD najpierw); brak – nie znaleziono', async () => {
  expect(await resolveBarcode('1', { findOnShelf: noShelf, search: async () => [cand('a')] })).toEqual({
    status: 'found',
    candidate: cand('a'),
  });
  const many = await resolveBarcode('1', {
    findOnShelf: noShelf,
    search: async () => [cand('v', ['12" Vinyl']), cand('c')],
  });
  expect(many).toMatchObject({ status: 'many' });
  expect(many.status === 'many' && many.candidates!.map((c) => c.mbid)).toEqual(['c', 'v']);
  expect(await resolveBarcode('1', { findOnShelf: noShelf, search: async () => [] })).toEqual({ status: 'none' });
});

test('błąd sieci – błąd z komunikatem', async () => {
  const r = await resolveBarcode('1', {
    findOnShelf: noShelf,
    search: async () => {
      throw new NetworkError('3 próby: brak sieci');
    },
  });
  expect(r).toEqual({ status: 'error', error: '3 próby: brak sieci' });
});

test('searchItem ustawia wynik w liście; pozycja usunięta w międzyczasie – bez błędu', async () => {
  const store = createBatchStore();
  const a = store.add('1')!;
  await searchItem(store, a, { findOnShelf: noShelf, search: async () => [cand('a')] });
  expect(store.getSnapshot()[0]).toMatchObject({ status: 'found', candidate: { mbid: 'a' } });

  const b = store.add('2')!;
  let resolve!: (r: ReleaseCandidate[]) => void;
  const pending = searchItem(store, b, {
    findOnShelf: noShelf,
    search: () => new Promise((r) => (resolve = r)),
  });
  store.remove(b.id);
  resolve([]);
  await pending;
  expect(store.getSnapshot()).toHaveLength(1);
});

test('ponowienie: pozycja wraca do „szukam”, potem wynik', async () => {
  const store = createBatchStore();
  const a = store.add('1')!;
  store.update(a.id, { status: 'error', error: 'x' });
  const statuses: string[] = [];
  store.subscribe(() => statuses.push(store.getSnapshot()[0].status));
  await searchItem(store, store.getSnapshot()[0], { findOnShelf: noShelf, search: async () => [] });
  expect(statuses).toEqual(['searching', 'none']);
});

test('błąd odczytu półki – stan „błąd”, nie wyjątek', async () => {
  const r = await resolveBarcode('1', {
    findOnShelf: () => {
      throw new Error('baza');
    },
    search: async () => [],
  });
  expect(r).toEqual({ status: 'error', error: 'baza' });
});

describe('przeciążony MusicBrainz przy skanowaniu seryjnym', () => {
  const busy = () => new NetworkError('5 prób: MusicBrainz jest przeciążony (HTTP 503)', true);

  test('pozycja zostaje w „szukam” i po przerwie szuka ponownie, zamiast kończyć się błędem', async () => {
    const store = createBatchStore();
    const a = store.add('1')!;
    const waits: number[] = [];
    let calls = 0;
    await searchItem(store, a, {
      findOnShelf: noShelf,
      search: async () => {
        if (calls++ === 0) throw busy();
        return [cand('a')];
      },
      wait: async (ms) => {
        waits.push(ms);
        expect(store.getSnapshot()[0].status).toBe('searching');
      },
    });
    expect(waits).toEqual([10000]);
    expect(store.getSnapshot()[0]).toMatchObject({ status: 'found', candidate: { mbid: 'a' } });
  });

  test('po 4 dodatkowych rundach – błąd z komunikatem (do ręcznego ponowienia)', async () => {
    const store = createBatchStore();
    const a = store.add('1')!;
    const search = jest.fn(async () => {
      throw busy();
    });
    await searchItem(store, a, { findOnShelf: noShelf, search, wait: async () => {} });
    expect(search).toHaveBeenCalledTimes(5);
    expect(store.getSnapshot()[0]).toMatchObject({ status: 'error', error: busy().message });
  });

  test('brak sieci (nie przeciążenie) – błąd od razu', async () => {
    const store = createBatchStore();
    const a = store.add('1')!;
    const search = jest.fn(async () => {
      throw new NetworkError('3 próby: brak sieci');
    });
    await searchItem(store, a, { findOnShelf: noShelf, search, wait: async () => {} });
    expect(search).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot()[0].status).toBe('error');
  });

  test('pozycja usunięta w czasie przerwy – bez ponownego szukania', async () => {
    const store = createBatchStore();
    const a = store.add('1')!;
    const search = jest.fn(async () => {
      throw busy();
    });
    await searchItem(store, a, { findOnShelf: noShelf, search, wait: async () => store.remove(a.id) });
    expect(search).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot()).toHaveLength(0);
  });
});

test('resumeSearches: po starcie szuka tylko pozycji przerwanych w trakcie szukania', async () => {
  const store = createBatchStore();
  store.add('1');
  const b = store.add('2')!;
  store.set(b.id, { status: 'none' });
  const search = jest.fn(async () => [cand('a')]);
  await resumeSearches(store, { findOnShelf: noShelf, search });
  expect(search).toHaveBeenCalledTimes(1);
  expect(store.getSnapshot().map((i) => i.status)).toEqual(['found', 'none']);
});
