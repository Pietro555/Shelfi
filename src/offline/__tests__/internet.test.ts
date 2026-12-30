import { getNetworkStateAsync, NetworkStateType } from 'expo-network';

import { assertInternet, internetState, NoInternetError } from '../internet';
import { resetOfflineModeCache, setOfflineMode } from '../offlineMode';
import { setNetwork } from '../testing/network';

afterEach(() => {
  setNetwork('ok');
  setOfflineMode(false, null);
  resetOfflineModeCache();
});

test('brak sieci tylko wtedy, gdy telefon zgłasza brak połączenia', () => {
  expect(internetState({ type: NetworkStateType.NONE, isConnected: false, isInternetReachable: false })).toBe('none');
  expect(internetState({ type: NetworkStateType.WIFI, isConnected: true, isInternetReachable: true })).toBe('ok');
});

test('sieć bez potwierdzonego internetu (np. Wi-Fi z logowaniem, VPN) to tylko ostrzeżenie', () => {
  expect(internetState({ type: NetworkStateType.WIFI, isConnected: true, isInternetReachable: false })).toBe('weak');
});

test('stan nieznany (przed odczytem albo nierozpoznana sieć) nie ostrzega', () => {
  expect(internetState({})).toBe('ok');
  expect(internetState({ type: NetworkStateType.UNKNOWN, isConnected: false, isInternetReachable: false })).toBe('ok');
});

test('assertInternet rzuca NoInternetError tylko bez połączenia', async () => {
  await expect(assertInternet()).resolves.toBeUndefined();
  setNetwork('weak');
  await expect(assertInternet()).resolves.toBeUndefined();
  setNetwork('none');
  await expect(assertInternet()).rejects.toBeInstanceOf(NoInternetError);
});

test('assertInternet przepuszcza zapytanie, gdy stanu sieci nie da się odczytać', async () => {
  (getNetworkStateAsync as jest.Mock).mockRejectedValueOnce(new Error('brak uprawnienia'));
  await expect(assertInternet()).resolves.toBeUndefined();
});

test('w trybie offline assertInternet milczy: komunikat o trybie offline daje samo zapytanie', async () => {
  setNetwork('none');
  setOfflineMode(true, null);
  await expect(assertInternet()).resolves.toBeUndefined();
});
