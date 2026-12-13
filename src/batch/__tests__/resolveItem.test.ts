import { NetworkError } from '@/musicbrainz/client';
import type { ReleaseCandidate } from '@/musicbrainz/types';

import { createBatchStore } from '../batchStore';
import { resolveBarcode, searchItem } from '../resolveItem';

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
