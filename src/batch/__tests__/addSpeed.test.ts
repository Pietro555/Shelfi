import { createTestDb } from '@/db/testing/testDb';
import { createExtrasQueue } from '@/enrich/extrasQueue';
import { createMusicBrainzClient, type Fetch } from '@/musicbrainz/client';
import { addAlbum, listShelf } from '@/shelf/repository';

import { addFoundItems } from '../addFound';
import { createBatchStore } from '../batchStore';

const COUNT = 20;

afterEach(() => jest.useRealTimers());

test('20 płyt: jedno zapytanie na płytę do trafienia na półkę (ok. 21 s), reszta danych później w tle', async () => {
  jest.useFakeTimers({ now: 0 });
  let requests = 0;
  const fetch = (async (url: string) => {
    requests += 1;
    const id = new URL(url).pathname.split('/').pop();
    const release = {
      id,
      title: id,
      'release-group': { id: `g-${id}` },
      'artist-credit': [{ artist: { id, name: id } }],
    };
    return new Response(JSON.stringify(release), { status: 200 });
  }) as unknown as Fetch;
  const mb = createMusicBrainzClient({ fetch });
  const db = createTestDb();
  const queue = createExtrasQueue();
  queue.start(db, {
    downloadCover: async () => null,
    findDiscImage: async () => null,
    downloadDiscImage: async () => null,
    fetchReleaseGroupGenres: mb.background.getReleaseGroupGenres,
    fetchReleaseGroupLinks: mb.background.getReleaseGroupLinks,
    fetchBio: async (mbid) => {
      await mb.background.getArtistUrlRels(mbid);
      return null;
    },
    downloadArtistImage: async () => null,
    deleteFile: () => {},
    isOffline: () => false,
  });
  const store = createBatchStore();
  for (let i = 0; i < COUNT; i++) {
    const item = store.add(String(i))!;
    store.set(item.id, { status: 'found', candidate: { mbid: `m${i}`, title: 'T' } as never });
  }
  let onShelfAt = 0;
  void addFoundItems(
    store,
    {
      loadRelease: mb.getRelease,
      loadCover: async () => {},
      addAlbum: (a) => addAlbum(db, a),
      deleteFile: () => {},
      queueExtras: queue.add,
    },
    () => {},
  ).then(() => {
    onShelfAt = Date.now();
  });
  await jest.runAllTimersAsync();
  await queue.idle();
  expect(listShelf(db)).toHaveLength(COUNT);
  // Przed zmianą płyty czekały na wszystkie 80 zapytań (ok. 87 s).
  expect({ onShelfAt, doneAt: Date.now(), requests }).toEqual({ onShelfAt: 20900, doneAt: 86900, requests: 80 });
});
