import { renderHook } from '@testing-library/react-native';

import { isTestVariant } from '@/appVariant';
import { runStartupUpdateCheck } from '@/update/updateState';
import { useStartupUpdateCheck } from '@/update/useStartupUpdateCheck';

jest.mock('@/appVariant', () => ({ isTestVariant: jest.fn() }));
jest.mock('@/update/nativeApkInstaller', () => ({ clearStaleUpdates: jest.fn() }));
jest.mock('@/update/updateState', () => ({ runStartupUpdateCheck: jest.fn().mockResolvedValue(undefined) }));

beforeEach(() => jest.mocked(runStartupUpdateCheck).mockClear());

test('zwykła aplikacja sprawdza aktualizacje przy starcie', async () => {
  jest.mocked(isTestVariant).mockReturnValue(false);
  await renderHook(() => useStartupUpdateCheck());
  expect(runStartupUpdateCheck).toHaveBeenCalledTimes(1);
});

test('wariant testowy nie sprawdza aktualizacji przy starcie', async () => {
  jest.mocked(isTestVariant).mockReturnValue(true);
  await renderHook(() => useStartupUpdateCheck());
  expect(runStartupUpdateCheck).not.toHaveBeenCalled();
});
