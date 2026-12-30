import type { AlbumDetails } from '@/shelf/types';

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
  catalogNumber: '',
  country: '',
  barcode: '',
};

test('formToNewAlbum tworzy album MANUAL bez mbid', () => {
  expect(formToNewAlbum(values, '/saved.jpg')).toEqual({
    source: 'MANUAL',
    mbid: null,
    title: 'Demo',
    barcode: null,
    catalogNumber: null,
    country: null,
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

const album: AlbumDetails = {
    id: '1',
    mbid: null,
    title: 'Demo',
    artistCredit: 'Zespół',
    year: 2024,
    label: null,
    barcode: null,
    favorite: false,
    catalogNumber: null,
    country: null,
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
};

test('albumToForm odtwarza wartości formularza', () => {
  const form = albumToForm(album);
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
    catalogNumber: '',
    country: '',
    barcode: '',
  });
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

test('numer katalogowy i kraj: nowa płyta – pusty to null, nazwa kraju zapisana jako kod MB', () => {
  expect(formToNewAlbum({ ...values, catalogNumber: ' KK 001 ', country: 'Polska' }, null)).toMatchObject({
    catalogNumber: 'KK 001',
    country: 'PL',
  });
});

test('numer katalogowy i kraj: edycja – kraj jako kod, nieznany tekst bez zmian', () => {
  expect(formToEdit({ ...values, catalogNumber: 'X1', country: 'Atlantyda' }, null)).toMatchObject({
    catalogNumber: 'X1',
    country: 'Atlantyda',
  });
});

test('albumToForm: kod kraju jako nazwa, brak danych jako pusty tekst', () => {
  const base = albumToForm(album);
  expect(base).toMatchObject({ catalogNumber: '', country: '' });
  expect(albumToForm({ ...album, catalogNumber: 'A1', country: 'GB' })).toMatchObject({
    catalogNumber: 'A1',
    country: 'Wielka Brytania',
  });
});

test('kod kreskowy: zapis bez spacji i kresek, puste pole to null', () => {
  expect(formToNewAlbum({ ...values, barcode: ' 590-1234 123457 ' }, null).barcode).toBe('5901234123457');
  expect(formToEdit({ ...values, barcode: '0 77774 64462 4' }, null).barcode).toBe('077774644624');
  expect(formToNewAlbum(values, null).barcode).toBeNull();
  expect(formToEdit(values, null).barcode).toBeNull();
});

test('kod kreskowy płyty trafia do formularza', () => {
  expect(albumToForm({ ...album, barcode: '5901234123457' }).barcode).toBe('5901234123457');
  expect(albumToForm(album).barcode).toBe('');
});
