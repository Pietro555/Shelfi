import { renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { resetOfflineModeCache, setOfflineMode } from '@/offline/offlineMode';

import { createExtrasQueue } from '../extrasQueue';
import { useExtrasQueue } from '../useExtrasQueue';

const mockDb = {};
jest.mock('@/db/DbProvider', () => ({ useDb: () => mockDb }));
jest.mock('@/enrich/services', () => ({ extrasQueueDeps: { fake: true } }));

afterEach(() => resetOfflineModeCache());

test('startuje kolejkę i budzi ją po powrocie do aplikacji oraz po wyłączeniu trybu offline', async () => {
  let onState!: (s: AppStateStatus) => void;
  const remove = jest.fn();
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_t: string, l: typeof onState) => {
    onState = l;
    return { remove };
  }) as never);
  const queue = createExtrasQueue();
  const start = jest.spyOn(queue, 'start').mockImplementation(() => {});
  const wake = jest.spyOn(queue, 'wake');
  const view = await renderHook(() => useExtrasQueue(queue));
  expect(start).toHaveBeenCalledWith(mockDb, { fake: true });
  onState('background');
  expect(wake).not.toHaveBeenCalled();
  onState('active');
  expect(wake).toHaveBeenCalledTimes(1);
  setOfflineMode(true, null);
  expect(wake).toHaveBeenCalledTimes(1);
  setOfflineMode(false, null);
  expect(wake).toHaveBeenCalledTimes(2);
  await view.unmount();
  expect(remove).toHaveBeenCalled();
  setOfflineMode(true, null);
  setOfflineMode(false, null);
  expect(wake).toHaveBeenCalledTimes(2);
});
