import { fireEvent, render, screen } from '@testing-library/react-native';

import type { ArtistShelf } from '@/artist/artistShelf';
import { ArtistView } from '@/artist/components/ArtistView';
import type { DiscographyState } from '@/artist/useDiscography';

const shelf: ArtistShelf = {
  name: 'Linkin Park',
  mbid: 'art-lp',
  imagePath: null,
  albums: [
    { id: 'a1', title: 'Hybrid Theory', year: 2000, coverPath: null, releaseGroupMbid: 'rg-ht' },
    { id: 'a2', title: 'Live in Texas', year: 2003, coverPath: null, releaseGroupMbid: 'rg-live' },
  ],
};

const ready: DiscographyState = {
  status: 'ready',
  entries: [
    { id: 'rg-ht', title: 'Hybrid Theory', year: 2000, studio: true },
    { id: 'rg-live', title: 'Live in Texas', year: 2003, studio: false },
    { id: 'rg-met', title: 'Meteora', year: 2003, studio: true },
  ],
};

function setup(discography: DiscographyState, s: ArtistShelf = shelf) {
  const onOpenAlbum = jest.fn();
  const onRetry = jest.fn();
  return {
    onOpenAlbum,
    onRetry,
    view: render(<ArtistView shelf={s} discography={discography} onOpenAlbum={onOpenAlbum} onRetry={onRetry} />),
  };
}

test('dyskografia: licznik, posiadane otwierają płytę, brakujące są oznaczone', async () => {
  const { onOpenAlbum, view } = setup(ready);
  await view;
  expect(screen.getByText('Linkin Park')).toBeTruthy();
  expect(screen.getByText('Masz 1 z 2 albumów')).toBeTruthy();
  expect(screen.getByText('Meteora')).toBeTruthy();
  expect(screen.getByText('Brak')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Hybrid Theory, na półce'));
  expect(onOpenAlbum).toHaveBeenCalledWith('a1');
});

test('filtr Brakuje i przełącznik pozostałych typów', async () => {
  const { view } = setup(ready);
  await view;
  await fireEvent.press(screen.getByText('Brakuje'));
  expect(screen.queryByText('Hybrid Theory')).toBeNull();
  expect(screen.getByText('Meteora')).toBeTruthy();

  await fireEvent.press(screen.getByText('Wszystkie'));
  await fireEvent(screen.getByLabelText('Pokaż też EP-ki, koncertowe i kompilacje'), 'valueChange', true);
  expect(screen.getByText('Masz 2 z 3 albumów')).toBeTruthy();
});

test('ładowanie: od razu posiadane płyty i komunikat', async () => {
  const { view } = setup({ status: 'loading' });
  await view;
  expect(screen.getByText('Pobieram dyskografię…')).toBeTruthy();
  expect(screen.getByText('Hybrid Theory')).toBeTruthy();
  expect(screen.getByText('Live in Texas')).toBeTruthy();
  expect(screen.getByText('Na półce: 2 płyty')).toBeTruthy();
});

test('błąd sieci: posiadane płyty, powód i ponowienie', async () => {
  const { onRetry, view } = setup({ status: 'error', message: 'Brak połączenia z internetem' });
  await view;
  expect(screen.getByText('Nie udało się pobrać dyskografii (Brak połączenia z internetem)')).toBeTruthy();
  expect(screen.getByText('Hybrid Theory')).toBeTruthy();
  await fireEvent.press(screen.getByText('Spróbuj ponownie'));
  expect(onRetry).toHaveBeenCalled();
});

test('artysta bez identyfikatora MusicBrainz: dopisek o niedostępnej dyskografii', async () => {
  const { view } = setup({ status: 'unavailable' }, { ...shelf, mbid: null });
  await view;
  expect(screen.getByText(/Dyskografia niedostępna/)).toBeTruthy();
  expect(screen.getByText('Hybrid Theory')).toBeTruthy();
});

test('„Połącz z innym artystą” tylko z onMerge', async () => {
  const unavailable: DiscographyState = { status: 'unavailable' };
  const onMerge = jest.fn();
  await render(
    <ArtistView
      shelf={shelf}
      discography={unavailable}
      onOpenAlbum={jest.fn()}
      onRetry={jest.fn()}
      onMerge={onMerge}
    />,
  );
  await fireEvent.press(screen.getByText('Połącz z innym artystą'));
  expect(onMerge).toHaveBeenCalled();
});

test('bez onMerge nie ma przycisku łączenia', async () => {
  await render(<ArtistView shelf={shelf} discography={ready} onOpenAlbum={jest.fn()} onRetry={jest.fn()} />);
  expect(screen.queryByText('Połącz z innym artystą')).toBeNull();
});

test('brakujący album da się stuknąć, gdy można dodawać', async () => {
  const onAddMissing = jest.fn();
  await render(
    <ArtistView
      shelf={shelf}
      discography={ready}
      onOpenAlbum={jest.fn()}
      onRetry={jest.fn()}
      onAddMissing={onAddMissing}
    />,
  );
  await fireEvent.press(screen.getByLabelText('Meteora, brak na półce, dodaj'));
  expect(onAddMissing).toHaveBeenCalledWith({ id: 'rg-met', title: 'Meteora' });
});
