import { revealDelta } from '@/keyboard/revealDelta';

// Widoczny obszar przewijania: od 100 (pod nagłówkiem) do 500 (góra klawiatury); margines 16.
const visible = { visibleTop: 100, visibleBottom: 500, margin: 16 };

test('pole w całości widoczne – bez przewijania', () => {
  expect(revealDelta({ ...visible, top: 200, bottom: 250 })).toBe(0);
});

test('pole pod klawiaturą – przewija tak, by dół pola był nad klawiaturą z marginesem', () => {
  expect(revealDelta({ ...visible, top: 600, bottom: 650 })).toBe(650 + 16 - 500);
});

test('pole częściowo zasłonięte – dosuwa tylko brakującą część', () => {
  expect(revealDelta({ ...visible, top: 450, bottom: 495 })).toBe(495 + 16 - 500);
});

test('pole nad widocznym obszarem – przewija w górę', () => {
  expect(revealDelta({ ...visible, top: 50, bottom: 90 })).toBe(50 - 16 - 100);
});

test('pole wyższe niż widoczny obszar – pokazuje jego górę', () => {
  expect(revealDelta({ ...visible, top: 700, bottom: 1200 })).toBe(700 - 16 - 100);
});
