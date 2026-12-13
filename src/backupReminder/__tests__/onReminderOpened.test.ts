import * as Notifications from 'expo-notifications';

import { onReminderOpened } from '../notifications';

jest.mock('expo-notifications', () => ({
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponse: jest.fn(),
  clearLastNotificationResponse: jest.fn(),
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

const response = (identifier: string) => ({ notification: { request: { identifier } } });

test('stuknięcie, które uruchomiło aplikację (zimny start), też otwiera kopię – raz', () => {
  (Notifications.getLastNotificationResponse as jest.Mock).mockReturnValue(response('backup-reminder'));
  const onOpen = jest.fn();
  onReminderOpened(onOpen);
  expect(onOpen).toHaveBeenCalledTimes(1);
  expect(Notifications.clearLastNotificationResponse).toHaveBeenCalled();
});

test('inne powiadomienie przy starcie – nic', () => {
  (Notifications.getLastNotificationResponse as jest.Mock).mockReturnValue(response('inne'));
  const onOpen = jest.fn();
  onReminderOpened(onOpen);
  expect(onOpen).not.toHaveBeenCalled();
});

test('stuknięcie w działającej aplikacji – przez nasłuch', () => {
  (Notifications.getLastNotificationResponse as jest.Mock).mockReturnValue(null);
  const onOpen = jest.fn();
  onReminderOpened(onOpen);
  const listener = (Notifications.addNotificationResponseReceivedListener as jest.Mock).mock.calls.at(-1)[0];
  listener(response('backup-reminder'));
  expect(onOpen).toHaveBeenCalledTimes(1);
});
