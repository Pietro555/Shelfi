import { fireEvent, render, screen } from '@testing-library/react-native';
import { Appearance, Pressable, Text } from 'react-native';

import { ThemeProvider, useTheme, useThemeChoice } from '../ThemeProvider';
import type { KeyValueStore } from '../themeStorage';

function Probe() {
  const theme = useTheme();
  const [, setChoice] = useThemeChoice();
  return (
    <Pressable onPress={() => setChoice('pink')}>
      <Text>motyw:{theme.name}</Text>
    </Pressable>
  );
}

test('zapisany wybór wczytuje się, a zmiana jest zapisywana', async () => {
  const data: Record<string, string> = { 'shelfi.theme': 'dark' };
  const store: KeyValueStore = { getItemSync: (k) => data[k] ?? null, setItemSync: (k, v) => void (data[k] = v) };
  await render(
    <ThemeProvider store={store}>
      <Probe />
    </ThemeProvider>,
  );
  expect(screen.getByText('motyw:dark')).toBeTruthy();
  await fireEvent.press(screen.getByText('motyw:dark'));
  expect(screen.getByText('motyw:pink')).toBeTruthy();
  expect(data['shelfi.theme']).toBe('pink');
});

test('bez providera: motyw jasny', async () => {
  await render(<Probe />);
  expect(screen.getByText('motyw:light')).toBeTruthy();
});

test('wybór motywu ustawia tryb systemowy aplikacji (paski systemowe, okna), auto = wg systemu', async () => {
  const spy = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
  const data: Record<string, string> = { 'shelfi.theme': 'auto' };
  const store: KeyValueStore = { getItemSync: (k) => data[k] ?? null, setItemSync: (k, v) => void (data[k] = v) };
  await render(
    <ThemeProvider store={store}>
      <Probe />
    </ThemeProvider>,
  );
  expect(spy).toHaveBeenLastCalledWith('auto');
  await fireEvent.press(screen.getByText('motyw:light'));
  expect(screen.getByText('motyw:pink')).toBeTruthy();
  expect(spy).toHaveBeenLastCalledWith('light');
  spy.mockRestore();
});
