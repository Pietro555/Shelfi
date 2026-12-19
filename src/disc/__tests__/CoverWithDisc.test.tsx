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
  expect(screen.getByRole('button', { name: 'Płyta winylowa, kolor: Przezroczysty' })).toBeTruthy();
});

test('winyl bez koloru → czarny', async () => {
  await renderWith(true);
  expect(screen.getByRole('button', { name: 'Płyta winylowa, kolor: Czarny' })).toBeTruthy();
});

test('CD ignoruje kolor winylu', async () => {
  await renderWith(true, { format: 'CD', discColor: 'red' });
  expect(screen.getByRole('button', { name: 'Płyta CD' })).toBeTruthy();
});

test('zdjęcie płyty zamiast rysunku', async () => {
  await renderWith(true, { discImagePath: 'file:///disc.jpg' });
  expect(screen.getByRole('button', { name: 'Zdjęcie płyty' })).toBeTruthy();
  expect(screen.getByTestId('disc-photo').props.source).toEqual({ uri: 'file:///disc.jpg' });
});

test('etykieta jest tylko na przycisku (bez zagnieżdżonych elementów dostępności)', async () => {
  await renderWith(true, { discColor: 'red' });
  expect(screen.getAllByLabelText('Płyta winylowa, kolor: Czerwony')).toHaveLength(1);
});

test('format Inne: sama okładka, bez płyty (chyba że jest zdjęcie płyty)', async () => {
  await renderWith(false, { format: 'OTHER' });
  expect(screen.queryByTestId('disc')).toBeNull();
  await renderWith(false, { format: 'OTHER', discImagePath: 'file:///d.jpg' });
  expect(screen.getByTestId('disc-photo')).toBeOnTheScreen();
});

test('dźwięk przy wysunięciu: igła dla winyla, klik pudełka dla CD, cisza dla „Inne”', async () => {
  jest.useFakeTimers();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const sound = jest.fn();
  for (const format of ['VINYL', 'CD', 'OTHER'] as const) {
    const view = await render(<CoverWithDisc album={album({ format })} size={200} sound={sound} />);
    await act(async () => {
      jest.advanceTimersByTime(200);
    });
    await view.unmount();
  }
  jest.useRealTimers();
  expect(sound.mock.calls).toEqual([['vinylNeedle'], ['cdOpen']]);
});
