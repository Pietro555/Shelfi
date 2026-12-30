import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
// jest.mock jest wynoszony nad importy przez babel-jest, więc atrapy działają.
import { router as mockRouter } from 'expo-router';
import ScanScreen, { SERIAL_PAUSE_MS } from '@/app/add/scan';
import { batchStore } from '@/batch/batchStore';
import { resetOfflineModeCache, setOfflineMode } from '@/offline/offlineMode';
import { setNetwork } from '@/offline/testing/network';

jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
  useIsFocused: () => true,
}));

const mockGetPermission = jest.fn();
let mockPermission = { granted: false, canAskAgain: false };
type CameraProps = { zoom?: number; enableTorch?: boolean; onBarcodeScanned?: (e: { data: string }) => void };
const mockCameraProps: CameraProps[] = [];
jest.mock('expo-camera', () => ({
  CameraView: (props: CameraProps) => {
    mockCameraProps.push(props);
    return null;
  },
  useCameraPermissions: () => [mockPermission, jest.fn(), mockGetPermission],
}));

const mockFeedback = jest.fn();
jest.mock('@/barcode/scanFeedback', () => ({ scanFeedback: (kind: string) => mockFeedback(kind) }));

jest.mock('@/db/DbProvider', () => ({ useDb: () => ({}) }));
const mockSearch = jest.fn();
jest.mock('@/batch/services', () => ({
  resolveDeps: () => ({ findOnShelf: () => null, search: (q: unknown) => mockSearch(q) }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  batchStore.clear();
  mockSearch.mockResolvedValue([]);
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

const scan = async (code: string) => {
  const props = mockCameraProps[mockCameraProps.length - 1];
  // Bramka akceptuje kod po dwóch identycznych odczytach.
  await act(async () => {
    props.onBarcodeScanned?.({ data: code });
    props.onBarcodeScanned?.({ data: code });
  });
};

test('tryb seryjny: kod trafia na listę i jest wyszukiwany, skaner zostaje otwarty', async () => {
  mockPermission = { granted: true, canAskAgain: true };
  await render(<ScanScreen />);
  await fireEvent.press(screen.getByRole('switch', { name: 'Skanowanie seryjne' }));
  await scan('5901234123457');
  expect(mockRouter.dismissTo).not.toHaveBeenCalled();
  expect(mockSearch).toHaveBeenCalledWith({ barcode: '5901234123457' });
  expect(batchStore.getSnapshot().map((i) => i.barcode)).toEqual(['5901234123457']);
  expect(screen.getByText('Gotowe (1)')).toBeTruthy();
  await fireEvent.press(screen.getByText('Gotowe (1)'));
  expect(mockRouter.push).toHaveBeenCalledWith('/add/batch');
});

test('tryb seryjny: przerwa po odczycie, potem ten sam kod nie dubluje się na liście', async () => {
  jest.useFakeTimers();
  try {
    mockPermission = { granted: true, canAskAgain: true };
    await render(<ScanScreen />);
    await fireEvent.press(screen.getByRole('switch', { name: 'Skanowanie seryjne' }));
    await scan('5901234123457');
    await scan('4006381333931'); // w trakcie przerwy – ignorowany
    expect(batchStore.getSnapshot()).toHaveLength(1);
    await act(async () => {
      jest.advanceTimersByTime(SERIAL_PAUSE_MS);
    });
    await scan('5901234123457');
    expect(batchStore.getSnapshot()).toHaveLength(1);
    expect(screen.getByText('Ten kod jest już na liście')).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(SERIAL_PAUSE_MS);
    });
    await scan('4006381333931');
    expect(batchStore.getSnapshot()).toHaveLength(2);
  } finally {
    jest.useRealTimers();
  }
});

test('bez trybu seryjnego kod wraca do ekranu Dodaj', async () => {
  mockPermission = { granted: true, canAskAgain: true };
  await render(<ScanScreen />);
  await scan('5901234123457');
  expect(mockRouter.dismissTo).toHaveBeenCalledWith(
    expect.objectContaining({ pathname: '/add', params: expect.objectContaining({ barcode: '5901234123457' }) }),
  );
  expect(batchStore.getSnapshot()).toHaveLength(0);
});

test('niedokończona lista włącza tryb seryjny od razu', async () => {
  mockPermission = { granted: true, canAskAgain: true };
  batchStore.add('5901234123457');
  await render(<ScanScreen />);
  expect(screen.getByRole('switch', { name: 'Skanowanie seryjne' }).props.accessibilityState).toEqual({
    checked: true,
  });
});

test('wibracja: sukces po odczycie kodu (zwykłe skanowanie)', async () => {
  mockPermission = { granted: true, canAskAgain: true };
  await render(<ScanScreen />);
  await scan('5901234123457');
  expect(mockFeedback).toHaveBeenCalledTimes(1);
  expect(mockFeedback).toHaveBeenCalledWith('accepted');
});

test('wibracja w trybie seryjnym: sukces dla nowego kodu, ostrzeżenie dla powtórki', async () => {
  jest.useFakeTimers();
  try {
    mockPermission = { granted: true, canAskAgain: true };
    await render(<ScanScreen />);
    await fireEvent.press(screen.getByRole('switch', { name: 'Skanowanie seryjne' }));
    await scan('5901234123457');
    expect(mockFeedback).toHaveBeenLastCalledWith('accepted');
    await act(async () => {
      jest.advanceTimersByTime(SERIAL_PAUSE_MS);
    });
    await scan('5901234123457');
    expect(mockFeedback).toHaveBeenLastCalledWith('duplicate');
    expect(mockFeedback).toHaveBeenCalledTimes(2);
  } finally {
    jest.useRealTimers();
  }
});

describe('bez internetu', () => {
  beforeEach(() => {
    mockPermission = { granted: true, canAskAgain: true };
  });
  afterEach(() => {
    setNetwork('ok');
    setOfflineMode(false, null);
    resetOfflineModeCache();
  });

  test('skaner uprzedza przed skanem, inaczej w trybie zwykłym i seryjnym', async () => {
    setNetwork('none');
    await render(<ScanScreen />);
    expect(screen.getByText(/^Brak internetu.*czy płyta jest już na półce/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('switch', { name: 'Skanowanie seryjne' }));
    expect(screen.getByText(/^Brak internetu.*kody trafią na listę/)).toBeTruthy();
  });

  test('włączony tryb offline też jest widoczny w skanerze', async () => {
    setOfflineMode(true, null);
    await render(<ScanScreen />);
    expect(screen.getByText(/^Tryb offline.*czy płyta jest już na półce/)).toBeTruthy();
  });

  test('z internetem nie ma ostrzeżenia', async () => {
    await render(<ScanScreen />);
    expect(screen.queryByText(/^(Brak internetu|Tryb offline)/)).toBeNull();
  });
});
