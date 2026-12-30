import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import { router as mockRouter } from 'expo-router';
import ManualAddScreen from '@/app/add/manual';
import { batchStore } from '@/batch/batchStore';
import { useDb } from '@/db/DbProvider';
import * as repository from '@/shelf/repository';
import { findAlbumByBarcode, listShelf } from '@/shelf/repository';

let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), back: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@/db/DbProvider', () => {
  const { createTestDb } = jest.requireActual('@/db/testing/testDb');
  const db = createTestDb();
  return { useDb: () => db };
});

const fillAndSave = async () => {
  await fireEvent.changeText(screen.getByLabelText('Tytuł'), 'Demo');
  await fireEvent.changeText(screen.getByLabelText('Artysta'), 'Zespół');
  await fireEvent.press(screen.getByText('Dodaj na półkę'));
};

beforeEach(() => {
  jest.clearAllMocks();
  batchStore.clear();
});

test('z listy skanów: płyta z kodem na półce, pozycja „Dodano”, powrót do listy', async () => {
  const item = batchStore.add('5901234123457')!;
  batchStore.set(item.id, { status: 'none' });
  mockParams = { barcode: '5901234123457', batchItem: item.id };
  await render(<ManualAddScreen />);
  await fillAndSave();
  const saved = listShelf(useDb()).find((a) => a.title === 'Demo');
  expect(saved).toBeTruthy();
  expect(batchStore.getSnapshot()[0]).toMatchObject({
    status: 'added',
    albumId: saved!.id,
    title: 'Demo',
    artistCredit: 'Zespół',
  });
  // Wraca do listy także wtedy, gdy po drodze było wyszukiwanie po tytule.
  expect(mockRouter.dismissTo).toHaveBeenCalledWith('/add/batch');
});

test('bez listy skanów: powrót na półkę', async () => {
  mockParams = {};
  await render(<ManualAddScreen />);
  await fillAndSave();
  expect(mockRouter.dismissTo).toHaveBeenCalledWith('/');
});

test('błąd zapisu: komunikat zamiast awarii, zostajemy na ekranie', async () => {
  mockParams = {};
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const spy = jest.spyOn(repository, 'addAlbum').mockImplementationOnce(() => {
    throw new Error('disk full');
  });
  await render(<ManualAddScreen />);
  await fillAndSave();
  expect(alert).toHaveBeenCalledWith('Nie udało się dodać płyty', 'disk full');
  expect(mockRouter.dismissTo).not.toHaveBeenCalled();
  spy.mockRestore();
  alert.mockRestore();
});

test('kod z wyszukiwania jest w polu formularza i można go poprawić przed zapisem', async () => {
  mockParams = { barcode: '5901234123457' };
  await render(<ManualAddScreen />);
  expect(screen.getByLabelText('Kod kreskowy')).toHaveDisplayValue('5901234123457');
  await fireEvent.changeText(screen.getByLabelText('Kod kreskowy'), '4006381333931');
  await fillAndSave();
  expect(findAlbumByBarcode(useDb(), '4006381333931')).toMatchObject({ title: 'Demo' });
});
