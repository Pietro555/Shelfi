import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { AlbumDetailsView } from '@/shelf/components/AlbumDetailsView';
import type { TrackPreviews } from '@/preview/useTrackPreviews';
import type { AlbumDetails } from '@/shelf/types';

function album(overrides: Partial<AlbumDetails> = {}): AlbumDetails {
  return {
    id: 'a1',
    mbid: null,
    title: 'Abbey Road',
    artistCredit: 'The Beatles',
    year: 1969,
    label: 'Apple',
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
    artists: [
      {
        id: 'ar1',
        mbid: null,
        name: 'The Beatles',
        bio: null,
        bioLang: null,
        bioSourceUrl: null,
        imagePath: null,
        joinPhrase: null,
      },
    ],
    tracks: [
      { discNo: 1, side: null, position: 1, title: 'Come Together', lengthMs: 185000 },
      { discNo: 1, side: null, position: 2, title: 'Something', lengthMs: null },
    ],
    ...overrides,
  };
}

test('AlbumDetailsView pokazuje utwory z czasem m:ss', async () => {
  await render(<AlbumDetailsView album={album()} onDelete={jest.fn()} />);
  expect(screen.getByText('Come Together')).toBeOnTheScreen();
  expect(screen.getByText('3:05')).toBeOnTheScreen();
  expect(screen.getByText('Something')).toBeOnTheScreen();
  expect(screen.getByText('2')).toBeOnTheScreen();
  expect(screen.getAllByText(/^\d+:\d\d$/)).toHaveLength(1);
});

test('AlbumDetailsView pokazuje sekcję O artyście tylko gdy jest bio', async () => {
  const { rerender } = await render(<AlbumDetailsView album={album()} onDelete={jest.fn()} />);
  expect(screen.queryByText('O artyście')).toBeNull();

  const withBio = album({
    artists: [
      {
        id: 'ar1',
        mbid: null,
        name: 'The Beatles',
        bio: 'Brytyjski zespół rockowy.',
        bioLang: 'pl',
        bioSourceUrl: null,
        imagePath: null,
        joinPhrase: null,
      },
    ],
  });
  await rerender(<AlbumDetailsView album={withBio} onDelete={jest.fn()} />);
  expect(screen.getByText('O artyście')).toBeOnTheScreen();
  expect(screen.getByText('Brytyjski zespół rockowy.')).toBeOnTheScreen();
});

test('AlbumDetailsView: Usuń z półki wywołuje onDelete', async () => {
  const onDelete = jest.fn();
  await render(<AlbumDetailsView album={album()} onDelete={onDelete} />);
  await fireEvent.press(screen.getByText('Usuń z półki'));
  expect(onDelete).toHaveBeenCalledTimes(1);
});

test('akcje (np. „Dodaj na półkę”) są pod nagłówkiem płyty, a przed listą utworów', async () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  await render(<AlbumDetailsView album={album()} actions={<Text>AKCJA</Text>} />);
  const json = JSON.stringify(screen.toJSON());
  expect(json.indexOf('AKCJA')).toBeGreaterThan(json.indexOf('Abbey Road'));
  expect(json.indexOf('AKCJA')).toBeLessThan(json.indexOf('Utwory'));
});

test('sekcja O artyście pokazuje zdjęcie artysty, gdy jest', async () => {
  const a = album();
  a.artists[0] = { ...a.artists[0], bio: 'Opis', imagePath: 'file:///x/artist.jpg' };
  await render(<AlbumDetailsView album={a} />);
  expect(screen.getByLabelText('Zdjęcie: The Beatles')).toBeTruthy();
});

describe('gatunki i odsłuch', () => {
  test('pokazuje gatunki; bez gatunków nic', async () => {
    const { rerender } = await render(<AlbumDetailsView album={album({ genres: ['rock', 'pop'] })} />);
    expect(screen.getByText('rock')).toBeOnTheScreen();
    expect(screen.getByText('pop')).toBeOnTheScreen();
    await rerender(<AlbumDetailsView album={album({ genres: [] })} />);
    expect(screen.queryByText('rock')).toBeNull();
  });

  test('przyciski Spotify i YouTube otwierają link bezpośredni albo wyszukiwanie', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<AlbumDetailsView album={album({ spotifyUrl: 'https://open.spotify.com/album/a' })} />);
    await fireEvent.press(screen.getByLabelText('Posłuchaj w Spotify'));
    expect(open).toHaveBeenLastCalledWith('https://open.spotify.com/album/a');
    await fireEvent.press(screen.getByLabelText('Posłuchaj w YouTube'));
    expect(open).toHaveBeenLastCalledWith('https://music.youtube.com/search?q=The%20Beatles%20Abbey%20Road');
    open.mockRestore();
  });

  test('ekran płyty ma przycisk „Sprawdź cenę”', async () => {
    await render(<AlbumDetailsView album={album()} />);
    expect(screen.getByText('Sprawdź cenę')).toBeOnTheScreen();
  });
});

test('stuknięcie w artystę otwiera jego ekran; bez obsługi (podgląd) artysta to zwykły tekst', async () => {
  const onArtistPress = jest.fn();
  await render(<AlbumDetailsView album={album()} onArtistPress={onArtistPress} />);
  await fireEvent.press(screen.getByLabelText('Artysta: The Beatles'));
  expect(onArtistPress).toHaveBeenCalledWith('The Beatles');

  await render(<AlbumDetailsView album={album()} />);
  expect(screen.queryByLabelText('Artysta: The Beatles')).toBeNull();
  expect(screen.getByText('The Beatles')).toBeTruthy();
});

test('płyta wspólna: każdy artysta prowadzi do swojego ekranu', async () => {
  const onArtistPress = jest.fn();
  const artist = { mbid: null, bio: null, bioLang: null, bioSourceUrl: null, imagePath: null };
  const shared = album({
    artistCredit: 'Queen & David Bowie',
    artists: [
      { ...artist, id: 'q', name: 'Queen', joinPhrase: ' & ' },
      { ...artist, id: 'b', name: 'David Bowie', joinPhrase: null },
    ],
  });
  await render(<AlbumDetailsView album={shared} onArtistPress={onArtistPress} />);
  await fireEvent.press(screen.getByLabelText('Artysta: Queen'));
  await fireEvent.press(screen.getByLabelText('Artysta: David Bowie'));
  expect(onArtistPress.mock.calls).toEqual([['Queen'], ['David Bowie']]);
  expect(screen.getByText('&')).toBeTruthy();
});

describe('winyl: strony i obroty', () => {
  const sides = [
    { discNo: 1, side: 'A', position: 1, title: 'A jeden', lengthMs: null },
    { discNo: 1, side: 'A', position: 2, title: 'A dwa', lengthMs: null },
    { discNo: 1, side: 'B', position: 3, title: 'B jeden', lengthMs: null },
    { discNo: 2, side: 'C', position: 1, title: 'C jeden', lengthMs: null },
  ];

  test('utwory w stronach zamiast płyt, numery „A1”, „B1”', async () => {
    await render(<AlbumDetailsView album={album({ format: 'VINYL', tracks: sides })} />);
    expect(screen.getByText('Strona A')).toBeOnTheScreen();
    expect(screen.getByText('Strona B')).toBeOnTheScreen();
    expect(screen.getByText('Strona C')).toBeOnTheScreen();
    expect(screen.queryByText(/^Płyta \d/)).toBeNull();
    expect(screen.getByText('A2')).toBeOnTheScreen();
    expect(screen.getByText('B1')).toBeOnTheScreen();
  });

  test('obroty w linii z danymi; szacowane z uwagą', async () => {
    await render(<AlbumDetailsView album={album({ format: 'VINYL', speed: 45, speedGuessed: true })} />);
    expect(screen.getByText('1969 · Apple · Winyl · 45 obr./min')).toBeOnTheScreen();
    expect(screen.getByText(/szacowane/)).toBeOnTheScreen();
  });

  test('obroty wybrane – bez uwagi; format Inne', async () => {
    await render(<AlbumDetailsView album={album({ format: 'VINYL', speed: 33 })} />);
    expect(screen.getByText('1969 · Apple · Winyl · 33 obr./min')).toBeOnTheScreen();
    expect(screen.queryByText(/szacowane/)).toBeNull();
  });

  test('format Inne w linii z danymi', async () => {
    await render(<AlbumDetailsView album={album({ format: 'OTHER' })} />);
    expect(screen.getByText('1969 · Apple · Inne')).toBeOnTheScreen();
  });
});

test('dane wydania: numer katalogowy i kraj po polsku, łączny czas utworów', async () => {
  await render(
    <AlbumDetailsView
      album={album({
        catalogNumber: 'PCS 7088',
        country: 'GB',
        tracks: [
          { discNo: 1, side: null, position: 1, title: 'A', lengthMs: 185000 },
          { discNo: 1, side: null, position: 2, title: 'B', lengthMs: 60000 },
        ],
      })}
    />,
  );
  expect(screen.getByText('Nr kat. PCS 7088 · Wielka Brytania')).toBeOnTheScreen();
  expect(screen.getByText('Łącznie 4:05')).toBeOnTheScreen();
});

test('serduszko: bez onToggleFavorite go nie ma, z nim przełącza ulubione', async () => {
  const onToggle = jest.fn();
  const view = await render(<AlbumDetailsView album={album()} />);
  expect(screen.queryByRole('button', { name: /ulubion/ })).toBeNull();
  await view.rerender(<AlbumDetailsView album={album()} onToggleFavorite={onToggle} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Dodaj do ulubionych' }));
  expect(onToggle).toHaveBeenCalledWith(true);
  await view.rerender(<AlbumDetailsView album={album({ favorite: true })} onToggleFavorite={onToggle} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Usuń z ulubionych' }));
  expect(onToggle).toHaveBeenLastCalledWith(false);
});

describe('odsłuch fragmentów', () => {
  const previews = (over: Partial<TrackPreviews> = {}): TrackPreviews => ({
    status: 'ready',
    available: [true, false],
    current: null,
    playing: false,
    positionSec: 0,
    durationSec: 0,
    failed: false,
    toggle: jest.fn(),
    stop: jest.fn(),
    seek: jest.fn(),
    ...over,
  });

  test('przycisk tylko przy utworze z fragmentem, stuknięcie go włącza; podpis źródła', async () => {
    const p = previews();
    await render(<AlbumDetailsView album={album()} previews={p} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Posłuchaj fragmentu: Come Together' }));
    expect(p.toggle).toHaveBeenCalledWith(0);
    expect(screen.queryByRole('button', { name: 'Posłuchaj fragmentu: Something' })).toBeNull();
    expect(screen.getByText('Fragmenty 30 s z serwisu Deezer')).toBeTruthy();
  });

  test('grający utwór: pauza przy utworze i pasek z tytułem, który można zamknąć', async () => {
    const p = previews({ current: 0, playing: true, positionSec: 10, durationSec: 30 });
    await render(<AlbumDetailsView album={album()} previews={p} />);
    expect(screen.getByRole('button', { name: 'Pauza: Come Together' })).toBeTruthy();
    expect(screen.getByLabelText('Odsłuch: Come Together')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Zatrzymaj odsłuch' }));
    expect(p.stop).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Pauza' }));
    expect(p.toggle).toHaveBeenCalledWith(0);
  });

  test('bez fragmentów (np. offline) – bez przycisków i podpisu', async () => {
    await render(
      <AlbumDetailsView album={album()} previews={previews({ status: 'none', available: [false, false] })} />,
    );
    expect(screen.queryByText('Fragmenty 30 s z serwisu Deezer')).toBeNull();
    expect(screen.queryByRole('button', { name: /Posłuchaj fragmentu/ })).toBeNull();
  });

  test('błąd odtwarzania: komunikat na pasku zamiast ciszy', async () => {
    await render(<AlbumDetailsView album={album()} previews={previews({ current: 0, failed: true })} />);
    expect(screen.getByText('Nie udało się odtworzyć fragmentu. Spróbuj ponownie.')).toBeTruthy();
  });

  test('pasek postępu: stuknięcie lub przeciągnięcie przewija fragment, czytnik ekranu ±5 s', async () => {
    const p = previews({ current: 0, playing: true, positionSec: 10, durationSec: 30 });
    await render(<AlbumDetailsView album={album()} previews={p} />);
    const bar = screen.getByRole('adjustable', { name: 'Postęp fragmentu' });
    expect(screen.queryByText(/Nie udało się odtworzyć fragmentu/)).toBeNull();
    await fireEvent(bar, 'layout', { nativeEvent: { layout: { width: 300, height: 24, x: 0, y: 0 } } });
    await fireEvent(bar, 'responderGrant', { nativeEvent: { locationX: 150 } });
    await fireEvent(bar, 'responderMove', { nativeEvent: { locationX: 240 } });
    await fireEvent(bar, 'responderRelease', { nativeEvent: { locationX: 240 } });
    expect(p.seek).toHaveBeenCalledTimes(1);
    expect(p.seek).toHaveBeenCalledWith(24);
    await fireEvent(bar, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(p.seek).toHaveBeenLastCalledWith(15);
  });
});

test('składanka: wykonawca pod tytułem utworu; utwór artysty płyty bez dopisku', async () => {
  const track = (position: number, title: string, artistCredit: string | null) => ({
    discNo: 1,
    side: null,
    position,
    title,
    lengthMs: null,
    artistCredit,
  });
  await render(
    <AlbumDetailsView album={album({ tracks: [track(1, 'Arahja', 'Kult'), track(2, 'Outro', '')] })} />,
  );
  expect(screen.getByText('Arahja')).toBeTruthy();
  expect(screen.getByText('Kult')).toBeTruthy();
  expect(screen.getByText('Outro')).toBeTruthy();
});

test('kod kreskowy widoczny na ekranie płyty; bez kodu nie ma wiersza', async () => {
  const { rerender } = await render(<AlbumDetailsView album={album({ barcode: '5901234123457' })} />);
  expect(screen.getByText('Kod kreskowy: 5901234123457')).toBeOnTheScreen();
  await rerender(<AlbumDetailsView album={album()} />);
  expect(screen.queryByText(/Kod kreskowy/)).toBeNull();
});
