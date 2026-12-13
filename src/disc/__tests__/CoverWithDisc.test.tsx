import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Animated } from 'react-native';

import { CoverWithDisc } from '../CoverWithDisc';

const album = (over = {}) => ({
  title: 'Abbey Road',
  coverPath: null,
  format: 'VINYL' as const,
  discColor: null,
  discImagePath: null,
  ...over,
});

afterEach(() => jest.restoreAllMocks());

async function renderWith(reduceMotion: boolean, over = {}) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(reduceMotion);
  const timing = jest.spyOn(Animated, 'timing');
  await render(<CoverWithDisc album={album(over)} size={200} />);
  await act(async () => {});
  return timing;
}

test('płyta wysuwa się animacją przy wejściu', async () => {
  const timing = await renderWith(false);
  expect(timing).toHaveBeenCalled();
});

test('„ogranicz ruch” → bez animacji, płyta od razu wysunięta', async () => {
  const timing = await renderWith(true);
  expect(timing).not.toHaveBeenCalled();
  expect(screen.getByTestId('disc')).toBeTruthy();
});

test('stuknięcie płyty ją obraca', async () => {
  const timing = await renderWith(true);
  await fireEvent.press(screen.getByTestId('disc'));
  expect(timing).toHaveBeenCalledTimes(1);
});

test('winyl: nazwa koloru w opisie, domyślnie czarny', async () => {
  await renderWith(true, { discColor: 'clear' });
  expect(screen.getByLabelText('Płyta winylowa, kolor: Przezroczysty')).toBeTruthy();
});

test('winyl bez koloru → czarny', async () => {
  await renderWith(true);
  expect(screen.getByLabelText('Płyta winylowa, kolor: Czarny')).toBeTruthy();
});

test('CD ignoruje kolor winylu', async () => {
  await renderWith(true, { format: 'CD', discColor: 'red' });
  expect(screen.getByLabelText('Płyta CD')).toBeTruthy();
});

test('zdjęcie płyty zamiast rysunku', async () => {
  await renderWith(true, { discImagePath: 'file:///disc.jpg' });
  expect(screen.getByLabelText('Zdjęcie płyty').props.source).toEqual({ uri: 'file:///disc.jpg' });
});
