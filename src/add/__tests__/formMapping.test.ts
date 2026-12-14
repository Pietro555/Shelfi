import type { AlbumFormValues } from '../components/AlbumForm';
import { albumToForm, formToEdit, formToNewAlbum } from '../formMapping';

const values: AlbumFormValues = {
  title: 'Demo',
  artistName: 'Zespół',
  year: '2024',
  label: '',
  format: 'VINYL',
  tracksText: 'A 1:00\nB',
  notes: ' ',
  coverUri: '/c.jpg',
  discColor: 'red',
  speed: 45,
  speedGuessed: false,
  genres: 'rock, pop',
};

test('formToNewAlbum tworzy album MANUAL bez mbid', () => {
  expect(formToNewAlbum(values, '/saved.jpg')).toEqual({
    source: 'MANUAL',
    mbid: null,
    title: 'Demo',
    barcode: null,
    year: 2024,
    label: null,
    notes: null,
    format: 'VINYL',
    discColor: 'red',
    speed: 45,
    coverPath: '/saved.jpg',
    genres: ['rock', 'pop'],
    artists: [{ artist: { name: 'Zespół' } }],
    tracks: [
      { position: 1, title: 'A', lengthMs: 60000 },
      { position: 2, title: 'B', lengthMs: null },
    ],
  });
});

test('formToEdit z pustym rokiem daje null', () => {
  expect(formToEdit({ ...values, year: '' }, '/c.jpg')).toMatchObject({
    year: null,
    artistName: 'Zespół',
    coverPath: '/c.jpg',
  });
});

test('albumToForm odtwarza wartości formularza', () => {
  const form = albumToForm({
    id: '1',
    mbid: null,
    title: 'Demo',
    artistCredit: 'Zespół',
    year: 2024,
    label: null,
    barcode: null,
    format: 'CD',
    source: 'MANUAL',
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
    tracks: [{ discNo: 1, side: null, position: 1, title: 'A', lengthMs: 60000 }],
  });
  expect(form).toEqual({
    title: 'Demo',
    artistName: 'Zespół',
    year: '2024',
    label: '',
    format: 'CD',
    tracksText: 'A 1:00',
    notes: '',
    coverUri: null,
    discColor: null,
    speed: null,
    speedGuessed: false,
    genres: null,
  });
});

test('formToNewAlbum zapisuje kod kreskowy, gdy podany', () => {
  expect(formToNewAlbum(values, null, '5099750442227').barcode).toBe('5099750442227');
});

test('kolor płyty: zapis dla winylu, dla CD zawsze null', () => {
  expect(formToEdit(values, null).discColor).toBe('red');
  expect(formToEdit({ ...values, format: 'CD' }, null).discColor).toBeNull();
  expect(formToNewAlbum({ ...values, format: 'CD' }, null).discColor).toBeNull();
});

describe('gatunki w formularzu', () => {
  test('nowa płyta: gatunki z tekstu, pusty tekst = null', () => {
    expect(formToNewAlbum(values, null).genres).toEqual(['rock', 'pop']);
    expect(formToNewAlbum({ ...values, genres: '' }, null).genres).toBeNull();
  });

  test('edycja: tekst zmienia gatunki (pusty = brak), null = bez zmian', () => {
    expect(formToEdit(values, null).genres).toEqual(['rock', 'pop']);
    expect(formToEdit({ ...values, genres: '' }, null).genres).toEqual([]);
    expect(formToEdit({ ...values, genres: null }, null)).not.toHaveProperty('genres');
  });
});

describe('winyl: obroty i strony', () => {
  test('obroty zapisywane tylko dla winyla', () => {
    expect(formToNewAlbum(values, null).speed).toBe(45);
    expect(formToNewAlbum({ ...values, format: 'CD', speed: 45 }, null).speed).toBeNull();
    expect(formToEdit({ ...values, format: 'OTHER', speed: 45 }, null).speed).toBeNull();
  });

  test('edycja: nietknięte szacowane obroty nie są nadpisywane (zostaje uwaga „szacowane”)', () => {
    expect(formToEdit({ ...values, speed: 33, speedGuessed: true }, null)).not.toHaveProperty('speed');
    expect(formToEdit({ ...values, speed: 33, speedGuessed: false }, null).speed).toBe(33);
  });

  test('strony z nagłówków tylko dla winyla', () => {
    const text = 'Strona A\nJeden\nStrona B\nDwa';
    expect(formToNewAlbum({ ...values, tracksText: text }, null).tracks.map((t) => t.side)).toEqual(['A', 'B']);
    expect(formToEdit({ ...values, format: 'CD', tracksText: text }, null).tracks!.map((t) => t.side)).toEqual([
      undefined,
      undefined,
    ]);
  });
});
