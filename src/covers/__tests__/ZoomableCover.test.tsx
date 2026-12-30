import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import { ZoomableCover } from '../components/ZoomableCover';

beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
});
afterEach(() => jest.restoreAllMocks());

async function openCover() {
  await render(<ZoomableCover title="Abbey Road" coverPath="file:///c.jpg" size={200} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Powiększ okładkę: Abbey Road' }));
  await act(async () => {});
  await fireEvent(screen.getByTestId('cover-viewer'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } },
  });
}

const touch = (...points: [number, number][]) => ({
  nativeEvent: {
    pageX: points[0]?.[0] ?? 0,
    pageY: points[0]?.[1] ?? 0,
    touches: points.map(([pageX, pageY]) => ({ pageX, pageY })),
  },
});
const send = (name: string, ...points: [number, number][]) =>
  fireEvent(screen.getByTestId('cover-viewer'), name, touch(...points));

async function tap(x: number, y: number) {
  await send('responderGrant', [x, y]);
  await send('responderRelease');
}

function shownScale(): number {
  const { transform } = StyleSheet.flatten(screen.getByTestId('cover-viewer-zoom').props.style);
  return Object.assign({}, ...transform).scale;
}

test('stuknięcie otwiera okładkę, krzyżyk zamyka', async () => {
  await openCover();
  expect(screen.getByLabelText('Okładka na pełnym ekranie: Abbey Road').props.source).toEqual({ uri: 'file:///c.jpg' });
  await fireEvent.press(screen.getByRole('button', { name: 'Zamknij okładkę' }));
  expect(screen.queryByTestId('cover-viewer')).toBeNull();
});

test('bez okładki nie ma czego powiększać', async () => {
  await render(<ZoomableCover title="Abbey Road" coverPath={null} size={200} />);
  expect(screen.queryByRole('button')).toBeNull();
});

test('dwukrotne stuknięcie powiększa i pomniejsza, pojedyncze nic nie robi', async () => {
  await openCover();
  await tap(200, 400);
  expect(shownScale()).toBe(1);
  await tap(205, 402);
  expect(shownScale()).toBe(2.5);
  await tap(200, 400);
  await tap(200, 400);
  expect(shownScale()).toBe(1);
});

test('szczypanie powiększa i nie liczy się jako stuknięcie', async () => {
  await openCover();
  await send('responderGrant', [150, 400]);
  await send('responderMove', [150, 400], [250, 400]);
  await send('responderMove', [100, 400], [300, 400]);
  expect(shownScale()).toBeCloseTo(2);
  await send('responderRelease');
  await tap(200, 400);
  expect(shownScale()).toBeCloseTo(2);
});
