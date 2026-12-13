import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { ReminderSettingsCard } from '@/backupReminder/ReminderSettingsCard';
import { loadReminderSettings } from '@/backupReminder/reminderStorage';
import type { KeyValueStore } from '@/theme/themeStorage';

function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return { getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) };
}

test('bez zgody na powiadomienia włącznik zostaje wyłączony i widać wyjaśnienie', async () => {
  const store = memoryStore();
  const onChange = jest.fn();
  await render(<ReminderSettingsCard store={store} requestPermission={async () => false} onChange={onChange} />);
  await act(async () => {
    fireEvent(screen.getByRole('switch', { name: 'Przypominaj o kopii zapasowej' }), 'valueChange', true);
  });
  expect(screen.getByRole('switch', { name: 'Przypominaj o kopii zapasowej' }).props.value).toBe(false);
  expect(screen.getByText(/Brak zgody na powiadomienia/)).toBeTruthy();
  expect(loadReminderSettings(store).enabled).toBe(false);
});

test('włączenie pokazuje wybór okresu; „Co miesiąc” zapisuje i przelicza przypomnienie', async () => {
  const store = memoryStore();
  const onChange = jest.fn();
  await render(<ReminderSettingsCard store={store} requestPermission={async () => true} onChange={onChange} />);
  expect(screen.queryByRole('radio', { name: 'Co tydzień' })).toBeNull();
  await act(async () => {
    fireEvent(screen.getByRole('switch', { name: 'Przypominaj o kopii zapasowej' }), 'valueChange', true);
  });
  expect(screen.getByRole('radio', { name: 'Co tydzień' }).props.accessibilityState).toMatchObject({ checked: true });
  await fireEvent.press(screen.getByRole('radio', { name: 'Co miesiąc' }));
  expect(loadReminderSettings(store)).toEqual({ enabled: true, interval: 'month' });
  expect(onChange).toHaveBeenCalledTimes(2);
});
