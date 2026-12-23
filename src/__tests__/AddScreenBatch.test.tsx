import { fireEvent, render, screen } from '@testing-library/react-native';

import type { ReleaseCandidate } from '@/musicbrainz/types';
// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import { router } from 'expo-router';
import AddScreen from '@/app/add';
import { batchStore } from '@/batch/batchStore';

let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), back: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
}));

jest.mock('@/add/services', () => ({
  musicBrainz: {
    searchReleasesPage: async () => ({ results: [found], total: 1 }),
  },
}));

jest.mock('@/db/DbProvider', () => {
  const { createTestDb } = jest.requireActual('@/db/testing/testDb');
  const db = createTestDb();
  return { useDb: () => db };
});

const found: ReleaseCandidate = {
  mbid: 'r1',
  releaseGroupMbid: null,
  title: 'Limitowana',
  artistCredit: 'Zespół',
  year: 2020,
  country: null,
  label: null,
  barcode: null,
  formats: ['CD'],
  trackCount: 1,
  thumbnailUrl: '',
};

beforeEach(() => {
  jest.clearAllMocks();
  batchStore.clear();
});

test('z listy skanów: wybrane wydanie wraca na listę jako „znaleziono”, bez podglądu', async () => {
  const item = batchStore.add('5901234123457')!;
  batchStore.set(item.id, { status: 'none' });
  mockParams = { unmatched: '5901234123457', batchItem: item.id };
  await render(<AddScreen />);
  expect(screen.getByText(/kod 5901234123457 zostanie zapisany/)).toBeOnTheScreen();
  expect(screen.queryByText('Skanuj kod kreskowy')).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Tytuł lub artysta'), 'Limitowana');
  await fireEvent.press(screen.getByText('Szukaj'));
  await fireEvent.press(await screen.findByText('Limitowana'));
  expect(batchStore.getSnapshot()[0]).toMatchObject({ status: 'found', candidate: { mbid: 'r1' } });
  expect(router.back).toHaveBeenCalled();
  expect(router.push).not.toHaveBeenCalled();
});

test('z listy skanów: „Dodaj ręcznie” przekazuje kod i pozycję listy', async () => {
  const item = batchStore.add('5901234123457')!;
  batchStore.set(item.id, { status: 'none' });
  mockParams = { unmatched: '5901234123457', batchItem: item.id };
  await render(<AddScreen />);
  await fireEvent.press(screen.getByText('Dodaj ręcznie'));
  expect(router.push).toHaveBeenCalledWith({
    pathname: '/add/manual',
    params: { barcode: '5901234123457', batchItem: item.id },
  });
});

test('niedokończona lista skanów (np. po ponownym uruchomieniu) jest dostępna z ekranu „Dodaj płytę”', async () => {
  mockParams = {};
  const view = await render(<AddScreen />);
  expect(screen.queryByText(/Lista skanów/)).toBeNull();
  await view.unmount();
  batchStore.add('5901234123457');
  await render(<AddScreen />);
  await fireEvent.press(screen.getByText('Lista skanów (1)'));
  expect(router.push).toHaveBeenCalledWith('/add/batch');
});
