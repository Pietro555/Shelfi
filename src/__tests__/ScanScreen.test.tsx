import { fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import { router as mockRouter } from 'expo-router';
import ScanScreen from '@/app/add/scan';

jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
  useIsFocused: () => true,
}));

const mockGetPermission = jest.fn();
let mockPermission = { granted: false, canAskAgain: false };
jest.mock('expo-camera', () => ({
  CameraView: () => null,
  useCameraPermissions: () => [mockPermission, jest.fn(), mockGetPermission],
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockPermission = { granted: false, canAskAgain: false };
});

test('„Wpisz kod ręcznie” wraca do istniejącego ekranu Dodaj zamiast otwierać drugi', async () => {
  await render(<ScanScreen />);
  await fireEvent.press(screen.getByText('Wpisz kod ręcznie'));
  expect(mockRouter.dismissTo).toHaveBeenCalledWith('/add');
  expect(mockRouter.replace).not.toHaveBeenCalled();
});

test('po powrocie z Ustawień (aplikacja znów aktywna) uprawnienie jest sprawdzane ponownie', async () => {
  const listeners: ((s: AppStateStatus) => void)[] = [];
  const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    listeners.push(listener as (s: AppStateStatus) => void);
    return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
  await render(<ScanScreen />);
  expect(screen.getByText('Otwórz ustawienia')).toBeTruthy();
  listeners.forEach((l) => l('active'));
  expect(mockGetPermission).toHaveBeenCalled();
  spy.mockRestore();
});
