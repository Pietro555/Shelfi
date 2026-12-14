import { fireEvent, render, screen } from '@testing-library/react-native';

import { ALPHABET } from '@/shelf/alphaIndex';
import { AlphaIndexBar, nearestAvailable } from '@/shelf/components/AlphaIndexBar';

test('nearestAvailable: ta litera, następna, a na końcu poprzednia', () => {
  const available = new Set(['B', 'M']);
  expect(nearestAvailable(ALPHABET.indexOf('B'), available)).toBe('B');
  expect(nearestAvailable(ALPHABET.indexOf('C'), available)).toBe('M');
  expect(nearestAvailable(ALPHABET.indexOf('Z'), available)).toBe('M');
  expect(nearestAvailable(0, new Set())).toBeNull();
});

test('przeciąganie palcem wybiera litery z płytami, każdą raz, i pokazuje dużą literę', async () => {
  const onSelect = jest.fn();
  await render(<AlphaIndexBar available={new Set(['A', 'K', 'Z'])} onSelect={onSelect} />);
  const bar = screen.getByTestId('alpha-index');
  // 27 liter po 10 px.
  await fireEvent(bar, 'layout', { nativeEvent: { layout: { height: 270 } } });
  await fireEvent(bar, 'responderGrant', { nativeEvent: { locationY: 15 } }); // A
  expect(screen.getByTestId('alpha-index-bubble')).toBeOnTheScreen();
  await fireEvent(bar, 'responderMove', { nativeEvent: { locationY: 18 } }); // nadal A
  await fireEvent(bar, 'responderMove', { nativeEvent: { locationY: 25 } }); // B → najbliższa K
  await fireEvent(bar, 'responderMove', { nativeEvent: { locationY: 265 } }); // Z
  await fireEvent(bar, 'responderRelease', { nativeEvent: {} });
  expect(onSelect.mock.calls.map((c) => c[0])).toEqual(['A', 'K', 'Z']);
  expect(screen.queryByTestId('alpha-index-bubble')).toBeNull();
});
