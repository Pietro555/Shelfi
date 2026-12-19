import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import StorageScreen from '@/app/storage';
import { useDb } from '@/db/DbProvider';
import { listImageRefs } from '@/storage/imageRefs';
import type { DiskFile } from '@/storage/storageReport';

jest.mock('expo-router', () => ({
  useFocusEffect: (cb: () => void) => jest.requireActual('react').useEffect(cb, []),
}));

jest.mock('@/db/DbProvider', () => {
  const { createTestDb } = jest.requireActual('@/db/testing/testDb');
  const { addAlbum } = jest.requireActual('@/shelf/repository');
  const db = createTestDb();
  addAlbum(db, {
    source: 'MUSICBRAINZ',
    mbid: 'r1',
    title: 'Z MusicBrainz',
    coverPath: 'file:///covers/cover-mb.jpg',
    tracks: [],
    artists: [{ artist: { mbid: 'a1', name: 'Artysta' } }],
  });
  addAlbum(db, {
    source: 'MANUAL',
    title: 'Ręczna',
    coverPath: 'file:///covers/cover-own.jpg',
    tracks: [],
    artists: [{ artist: { name: 'Ktoś' } }],
  });
  return { useDb: () => db };
});

const MB = 1024 * 1024;
const files: { images: DiskFile[]; backups: DiskFile[] } = { images: [], backups: [] };

jest.mock('@/storage/storageFiles', () => ({
  listImageFiles: () => files.images,
  listBackupFiles: () => files.backups,
  availableBytes: () => 10 * 1024 * MB,
  deleteFiles: jest.fn((uris: string[]) => {
    files.images = files.images.filter((f) => !uris.includes(f.uri));
    files.backups = files.backups.filter((f) => !uris.includes(f.uri));
  }),
}));

beforeEach(() => {
  files.images = [
    { uri: 'file:///covers/cover-mb.jpg', size: 2 * MB },
    { uri: 'file:///covers/cover-own.jpg', size: 1 * MB },
    { uri: 'file:///covers/artist-stary.jpg', size: 512 * 1024, modifiedAt: 0 },
  ];
  files.backups = [];
});

test('pokazuje rozmiary kategorii, wolne miejsce i blokuje puste kategorie', async () => {
  await render(<StorageScreen />);
  expect(screen.getByText('Wolne miejsce w telefonie: 10,0 GB')).toBeOnTheScreen();
  expect(screen.getByText('Okładki płyt')).toBeOnTheScreen();
  expect(screen.getByText('3,0 MB · plików: 2')).toBeOnTheScreen();
  expect(screen.getByText('512 KB · plików: 1')).toBeOnTheScreen();
  expect(screen.getByLabelText('Usuń: Zdjęcia płyt')).toBeDisabled();
  expect(screen.getByLabelText('Usuń: Pliki kopii do udostępnienia')).toBeDisabled();
  expect(screen.getByLabelText('Usuń: Okładki płyt')).toBeEnabled();
});

test('usunięcie okładek pyta o zgodę i usuwa tylko okładki płyt z MusicBrainz', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await render(<StorageScreen />);
  await fireEvent.press(screen.getByLabelText('Usuń: Okładki płyt'));

  expect(alert).toHaveBeenCalledWith(
    'Usunąć okładki płyt?',
    expect.stringContaining('Do usunięcia: 1, zwolni 2,0 MB. Zostaje: 1.'),
    expect.any(Array),
  );
  const buttons = alert.mock.calls[0][2]!;
  await act(() => buttons.find((b) => b.text === 'Usuń')!.onPress!());

  expect(listImageRefs(useDb()).covers.map((r) => r.path)).toEqual(['file:///covers/cover-own.jpg']);
  expect(files.images.map((f) => f.uri)).not.toContain('file:///covers/cover-mb.jpg');
  expect(screen.getByText(/Zwolniono 2,0 MB/)).toBeOnTheScreen();
  expect(screen.getByLabelText('Usuń: Okładki płyt')).toBeDisabled();
});

test('nieużywane pliki usuwa od razu', async () => {
  // Wspólna baza: po poprzednim teście okładka z MusicBrainz nie ma już pliku.
  files.images = files.images.filter((f) => f.uri !== 'file:///covers/cover-mb.jpg');
  await render(<StorageScreen />);
  await fireEvent.press(screen.getByLabelText('Usuń: Nieużywane pliki'));
  expect(files.images.map((f) => f.uri)).not.toContain('file:///covers/artist-stary.jpg');
  expect(screen.getByText('Usunięto. Zwolniono 512 KB.')).toBeOnTheScreen();
});

test('brakujące pliki: karta tylko przy braku, naprawa po zgodzie czyści ścieżki w bazie', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  alert.mockClear();
  files.images = [];
  await render(<StorageScreen />);
  expect(screen.getByText('Brakujące pliki')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Napraw: Brakujące pliki'));

  expect(alert).toHaveBeenCalledWith('Naprawić brakujące pliki?', expect.any(String), expect.any(Array));
  const buttons = alert.mock.calls.at(-1)![2]!;
  await act(() => buttons.find((b) => b.text === 'Napraw')!.onPress!());

  expect(listImageRefs(useDb()).covers).toEqual([]);
  expect(screen.getByText(/Naprawiono: 1/)).toBeOnTheScreen();
  expect(screen.getByLabelText('Napraw: Brakujące pliki')).toBeDisabled();
});

test('bez brakujących plików karty nie ma', async () => {
  await render(<StorageScreen />);
  expect(screen.queryByText('Brakujące pliki')).toBeNull();
});
