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
const mockCameraProps: { zoom?: number; enableTorch?: boolean }[] = [];
jest.mock('expo-camera', () => ({
  CameraView: (props: { zoom?: number; enableTorch?: boolean }) => {
    mockCameraProps.push(props);
    return null;
  },
  useCameraPermissions: () => [mockPermission, jest.fn(), mockGetPermission],
}));

beforeEach(() => {
  jest.clearAllMocks();
  // Atrapa AppState w jest-expo nie zwraca subskrypcji; prawdziwe RN zwraca obiekt z remove().
  jest
    .spyOn(AppState, 'addEventListener')
    .mockReturnValue({ remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>);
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
  (AppState.addEventListener as jest.Mock).mockImplementation((_type, listener) => {
    listeners.push(listener as (s: AppStateStatus) => void);
    return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
  await render(<ScanScreen />);
  expect(screen.getByText('Otwórz ustawienia')).toBeTruthy();
  listeners.forEach((l) => l('active'));
  expect(mockGetPermission).toHaveBeenCalled();
});

test('zoom przełącza się 1x → 2x → 3x → 1x i zwiększa przybliżenie aparatu', async () => {
  mockPermission = { granted: true, canAskAgain: true };
  await render(<ScanScreen />);
  const zoom = () => mockCameraProps[mockCameraProps.length - 1].zoom ?? 0;
  expect(zoom()).toBe(0);
  await fireEvent.press(screen.getByText('1x'));
  const two = zoom();
  expect(two).toBeGreaterThan(0);
  await fireEvent.press(screen.getByText('2x'));
  expect(zoom()).toBeGreaterThan(two);
  await fireEvent.press(screen.getByText('3x'));
  expect(zoom()).toBe(0);
  expect(screen.getByText('1x')).toBeTruthy();
});

test('latarka nie zmienia napisu (przyciski nie skaczą), tylko włącza światło', async () => {
  mockPermission = { granted: true, canAskAgain: true };
  await render(<ScanScreen />);
  const torch = () => mockCameraProps[mockCameraProps.length - 1].enableTorch;
  expect(torch()).toBe(false);
  await fireEvent.press(screen.getByText('Latarka'));
  expect(torch()).toBe(true);
  expect(screen.getByText('Latarka')).toBeTruthy();
});

test('przyciski na podglądzie aparatu to ikony z krótkim podpisem i pełną nazwą dla czytnika ekranu', async () => {
  mockPermission = { granted: true, canAskAgain: true };
  await render(<ScanScreen />);
  expect(screen.getByText('Wpisz kod')).toBeTruthy();
  expect(screen.getByText('Przybliż')).toBeTruthy();
  expect(screen.getByRole('switch', { name: 'Latarka' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Wpisz kod ręcznie' }));
  expect(mockRouter.dismissTo).toHaveBeenCalledWith('/add');
});
