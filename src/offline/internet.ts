import { getNetworkStateAsync, NetworkStateType, useNetworkState, type NetworkState } from 'expo-network';

import { isOfflineMode, useOfflineMode } from './offlineMode';

/**
 * `none`: telefon nie ma żadnej sieci. `weak`: jest sieć, ale system nie potwierdził internetu (Wi-Fi z logowaniem,
 * router bez łącza, czasem VPN) – tylko ostrzegamy, bo zapytanie może się udać.
 */
export type InternetState = 'ok' | 'weak' | 'none';

export class NoInternetError extends Error {
  constructor() {
    super('Brak internetu');
    this.name = 'NoInternetError';
  }
}

/** Stan nieznany (przed pierwszym odczytem, nierozpoznany rodzaj sieci) liczy się jako `ok`, żeby nie blokować na wyrost. */
export function internetState(state: NetworkState): InternetState {
  if (state.type === NetworkStateType.NONE) return 'none';
  if (state.isConnected && state.isInternetReachable === false) return 'weak';
  return 'ok';
}

/**
 * Rzuca `NoInternetError`, gdy telefon nie ma sieci – od razu, zamiast po kilku próbach połączenia. W trybie offline
 * nic nie robi: właściwy komunikat daje wtedy `OfflineError` z samego zapytania.
 */
export async function assertInternet(): Promise<void> {
  if (isOfflineMode()) return;
  let state: InternetState;
  try {
    state = internetState(await getNetworkStateAsync());
  } catch {
    return; // stanu nie da się odczytać – niech rozstrzygnie zapytanie
  }
  if (state === 'none') throw new NoInternetError();
}

/** Dla ekranów: tryb offline albo stan sieci, odświeżany na bieżąco. */
export function useInternet(): InternetState | 'offlineMode' {
  const [offline] = useOfflineMode();
  const state = internetState(useNetworkState());
  return offline ? 'offlineMode' : state;
}
