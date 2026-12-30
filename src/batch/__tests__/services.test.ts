import { musicBrainz } from '@/add/services';
import { createTestDb } from '@/db/testing/testDb';
import { setNetwork } from '@/offline/testing/network';

import { resolveBarcode } from '../resolveItem';
import { resolveDeps } from '../services';

jest.mock('@/add/services', () => ({ musicBrainz: { searchReleases: jest.fn(async () => []) } }));
jest.mock('@/covers/coverFiles', () => ({ deleteCoverFile: jest.fn() }));

afterEach(() => setNetwork('ok'));

test('kod z listy bez internetu: od razu błąd, bez zapytania do MusicBrainz', async () => {
  setNetwork('none');
  const state = await resolveBarcode('5901234123457', resolveDeps(createTestDb()));
  expect(state).toEqual({ status: 'error', error: expect.stringMatching(/Brak internetu/) });
  expect(musicBrainz.searchReleases).not.toHaveBeenCalled();
});

test('kod z listy z internetem jest wyszukiwany', async () => {
  await expect(resolveBarcode('5901234123457', resolveDeps(createTestDb()))).resolves.toEqual({ status: 'none' });
  expect(musicBrainz.searchReleases).toHaveBeenCalledWith({ barcode: '5901234123457' });
});
