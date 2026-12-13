import { act, renderHook } from '@testing-library/react-native';

import { clearDiscographyCache, useDiscography } from '../useDiscography';

const page = { 'release-group-count': 1, 'release-groups': [{ id: 'rg', title: 'Meteora', 'primary-type': 'Album' }] };

beforeEach(() => clearDiscographyCache());

test('bez identyfikatora artysty: niedostępna, bez zapytań', async () => {
  const browse = jest.fn();
  const { result } = await renderHook(() => useDiscography(null, browse));
  expect(result.current.state).toEqual({ status: 'unavailable' });
  expect(browse).not.toHaveBeenCalled();
});

test('ładowanie → gotowe; drugi raz z pamięci bez zapytania', async () => {
  const browse = jest.fn(async () => page);
  const { result } = await renderHook(() => useDiscography('m', browse));
  expect(result.current.state.status).toBe('ready');
  expect(result.current.state).toMatchObject({ entries: [{ id: 'rg', title: 'Meteora' }] });

  const again = await renderHook(() => useDiscography('m', browse));
  expect(again.result.current.state.status).toBe('ready');
  expect(browse).toHaveBeenCalledTimes(1);
});

test('błąd sieci → komunikat; „Spróbuj ponownie” pyta jeszcze raz', async () => {
  const browse = jest.fn().mockRejectedValueOnce(new Error('Brak połączenia z internetem')).mockResolvedValueOnce(page);
  const { result } = await renderHook(() => useDiscography('m', browse));
  expect(result.current.state).toEqual({ status: 'error', message: 'Brak połączenia z internetem' });
  await act(async () => result.current.retry());
  expect(result.current.state.status).toBe('ready');
});
