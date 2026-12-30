import { fireEvent, render, screen } from '@testing-library/react-native';
// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import EditAlbumScreen from '@/app/album/[id]/edit';
import { useDb } from '@/db/DbProvider';
import type { ShelfDb } from '@/db/types';
import { addAlbum, findAlbumByBarcode, getAlbum } from '@/shelf/repository';

let mockId = '';
jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ id: mockId }),
}));
jest.mock('@/db/DbProvider', () => {
  const { createTestDb } = jest.requireActual('@/db/testing/testDb');
  const db = createTestDb();
  return { useDb: () => db };
});

const add = (db: ShelfDb, barcode: string | null) =>
  addAlbum(db, { source: 'MANUAL', title: 'Demo', barcode, artists: [{ artist: { name: 'Zespół' } }], tracks: [] });

test('kod dopisany w edycji: skaner rozpoznaje płytę jako posiadaną (także jako EAN-13 z zerem)', async () => {
  mockId = add(useDb(), null);
  await render(<EditAlbumScreen />);
  await fireEvent.changeText(screen.getByLabelText('Kod kreskowy'), '077774644624');
  await fireEvent.press(screen.getByText('Zapisz'));
  expect(findAlbumByBarcode(useDb(), '0077774644624')?.id).toBe(mockId);
});

test('wyczyszczenie pola usuwa kod, a edycja bez ruszania kodu go zostawia', async () => {
  mockId = add(useDb(), '12345');
  const first = await render(<EditAlbumScreen />);
  await fireEvent.changeText(screen.getByLabelText('Tytuł'), 'Demo 2');
  await fireEvent.press(screen.getByText('Zapisz'));
  expect(getAlbum(useDb(), mockId)).toMatchObject({ title: 'Demo 2', barcode: '12345' });
  await first.unmount();
  await render(<EditAlbumScreen />);
  await fireEvent.changeText(screen.getByLabelText('Kod kreskowy'), '');
  await fireEvent.press(screen.getByText('Zapisz'));
  expect(getAlbum(useDb(), mockId)!.barcode).toBeNull();
});
