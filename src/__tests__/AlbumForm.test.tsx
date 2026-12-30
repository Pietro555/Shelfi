import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { DeviceEventEmitter, StyleSheet } from 'react-native';

import { AlbumForm } from '@/add/components/AlbumForm';
import { AlbumDetailsView } from '@/shelf/components/AlbumDetailsView';

async function fill(label: string, value: string) {
  await fireEvent.changeText(screen.getByLabelText(label), value);
}

test('AlbumForm blokuje pusty tytuł i artystę z komunikatami', async () => {
  const onSubmit = jest.fn();
  await render(<AlbumForm onSubmit={onSubmit} submitLabel="Zapisz" />);
  await fireEvent.press(screen.getByText('Zapisz'));
  expect(screen.getByText('Podaj tytuł')).toBeOnTheScreen();
  expect(screen.getByText('Podaj artystę')).toBeOnTheScreen();
  expect(onSubmit).not.toHaveBeenCalled();
});

test('AlbumForm odrzuca rok 99', async () => {
  const onSubmit = jest.fn();
  await render(<AlbumForm onSubmit={onSubmit} submitLabel="Zapisz" />);
  await fill('Tytuł', 'X');
  await fill('Artysta', 'Y');
  await fill('Rok', '99');
  await fireEvent.press(screen.getByText('Zapisz'));
  expect(screen.getByText('Nieprawidłowy rok')).toBeOnTheScreen();
  expect(onSubmit).not.toHaveBeenCalled();
});

test('AlbumForm wysyła poprawne dane', async () => {
  const onSubmit = jest.fn();
  await render(<AlbumForm onSubmit={onSubmit} submitLabel="Zapisz" />);
  await fill('Tytuł', ' Demo ');
  await fill('Artysta', 'Zespół');
  await fill('Rok', '2024');
  await fill('Utwory (jeden w linii)', 'Intro 1:00\nOutro');
  await fireEvent.press(screen.getByText('Zapisz'));
  expect(onSubmit).toHaveBeenCalledWith(
    expect.objectContaining({
      title: 'Demo',
      artistName: 'Zespół',
      year: '2024',
      tracksText: 'Intro 1:00\nOutro',
      format: 'CD',
    }),
  );
});

test('AlbumDetailsView bez onDelete nie pokazuje Usuń', async () => {
  await render(
    <AlbumDetailsView
      album={{
        id: '',
        mbid: null,
        title: 'T',
        artistCredit: 'A',
        year: null,
        label: null,
        barcode: null,
        favorite: false,
        catalogNumber: null,
        country: null,
        format: 'CD',
        source: 'MUSICBRAINZ',
        coverPath: null,
        discImagePath: null,
        discColor: null,
        speed: null,
        speedGuessed: false,
        notes: null,
        genres: null,
        spotifyUrl: null,
        youtubeUrl: null,
        updatedAt: null,
        addedAt: 0,
        artistImagePath: null,
        artists: [],
        tracks: [],
      }}
    />,
  );
  expect(screen.queryByText('Usuń z półki')).toBeNull();
});

test('kolor płyty tylko dla winylu; wybór trafia do danych formularza', async () => {
  const onSubmit = jest.fn();
  await render(<AlbumForm onSubmit={onSubmit} submitLabel="Zapisz" initial={{ title: 'X', artistName: 'Y' }} />);
  expect(screen.queryByText('Kolor płyty')).toBeNull();
  await fireEvent.press(screen.getByText('Winyl'));
  expect(screen.getByText('Kolor płyty')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('radio', { name: 'Czerwony' }));
  await fireEvent.press(screen.getByText('Zapisz'));
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ format: 'VINYL', discColor: 'red' }));
});

test('AlbumForm: „Zrób zdjęcie” ustawia okładkę z aparatu', async () => {
  const onSubmit = jest.fn();
  const takePhoto = jest.fn().mockResolvedValue('file:///cache/photo.jpg');
  await render(<AlbumForm onSubmit={onSubmit} submitLabel="Zapisz" takePhoto={takePhoto} />);
  expect(screen.queryByText('Usuń okładkę')).toBeNull();
  await fireEvent.press(screen.getByText('Zrób zdjęcie'));
  expect(takePhoto).toHaveBeenCalled();
  expect(await screen.findByText('Usuń okładkę')).toBeOnTheScreen();
  await fill('Tytuł', 'X');
  await fill('Artysta', 'Y');
  await fireEvent.press(screen.getByText('Zapisz'));
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ coverUri: 'file:///cache/photo.jpg' }));
});

test('AlbumForm: anulowane zdjęcie nie zmienia okładki', async () => {
  const takePhoto = jest.fn().mockResolvedValue(null);
  await render(<AlbumForm onSubmit={jest.fn()} submitLabel="Zapisz" takePhoto={takePhoto} />);
  await fireEvent.press(screen.getByText('Zrób zdjęcie'));
  expect(takePhoto).toHaveBeenCalled();
  expect(screen.queryByText('Usuń okładkę')).toBeNull();
});

test('format Inne do wyboru; obroty tylko dla winyla', async () => {
  const onSubmit = jest.fn();
  await render(<AlbumForm onSubmit={onSubmit} submitLabel="Zapisz" initial={{ title: 'X', artistName: 'Y' }} />);
  expect(screen.queryByText('Obroty')).toBeNull();
  await fireEvent.press(screen.getByRole('radio', { name: 'Inne' }));
  expect(screen.queryByText('Obroty')).toBeNull();
  await fireEvent.press(screen.getByText('Zapisz'));
  expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ format: 'OTHER' }));

  await fireEvent.press(screen.getByRole('radio', { name: 'Winyl' }));
  await fireEvent.press(screen.getByRole('radio', { name: '45 obr./min' }));
  await fireEvent.press(screen.getByText('Zapisz'));
  expect(onSubmit).toHaveBeenLastCalledWith(
    expect.objectContaining({ format: 'VINYL', speed: 45, speedGuessed: false }),
  );
});

test('szacowane obroty: uwaga w formularzu, znika po wyborze', async () => {
  const onSubmit = jest.fn();
  await render(
    <AlbumForm
      onSubmit={onSubmit}
      submitLabel="Zapisz"
      initial={{ title: 'X', artistName: 'Y', format: 'VINYL', speed: 33, speedGuessed: true }}
    />,
  );
  expect(screen.getByText(/szacowane/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('radio', { name: '33 obr./min' }));
  expect(screen.queryByText(/szacowane/)).toBeNull();
  await fireEvent.press(screen.getByText('Zapisz'));
  expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ speed: 33, speedGuessed: false }));
});

test('AlbumForm robi miejsce pod treścią na klawiaturę, żeby dało się przewinąć do ostatnich pól', async () => {
  const padding = () => StyleSheet.flatten(screen.getByTestId('album-form').props.contentContainerStyle).paddingBottom;
  await render(<AlbumForm onSubmit={jest.fn()} submitLabel="Zapisz" />);
  expect(padding()).toBe(16);
  await act(async () => {
    DeviceEventEmitter.emit('keyboardDidShow', {
      endCoordinates: { screenX: 0, screenY: 500, width: 400, height: 300 },
    });
  });
  expect(padding()).toBe(16 + 300);
  await act(async () => {
    DeviceEventEmitter.emit('keyboardDidHide', null);
  });
  expect(padding()).toBe(16);
});

test('AlbumForm odrzuca wpisany kod kreskowy z błędną cyfrą kontrolną', async () => {
  const onSubmit = jest.fn();
  await render(<AlbumForm onSubmit={onSubmit} submitLabel="Zapisz" initial={{ title: 'X', artistName: 'Y' }} />);
  await fill('Kod kreskowy', '5901234123458');
  await fireEvent.press(screen.getByText('Zapisz'));
  expect(screen.getByText('Nieprawidłowy kod – sprawdź cyfry (12 lub 13)')).toBeOnTheScreen();
  // Pole z błędem bywa poza ekranem, więc informacja stoi też przy przycisku.
  expect(screen.getByText('Popraw pola oznaczone na czerwono')).toBeOnTheScreen();
  expect(onSubmit).not.toHaveBeenCalled();
  await fill('Kod kreskowy', '5901234123457');
  await fireEvent.press(screen.getByText('Zapisz'));
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ barcode: '5901234123457' }));
});

test('AlbumForm nie blokuje zapisu przy nietkniętym nietypowym kodzie z MusicBrainz', async () => {
  const onSubmit = jest.fn();
  await render(
    <AlbumForm onSubmit={onSubmit} submitLabel="Zapisz" initial={{ title: 'X', artistName: 'Y', barcode: '12345' }} />,
  );
  await fireEvent.press(screen.getByText('Zapisz'));
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ barcode: '12345' }));
});
