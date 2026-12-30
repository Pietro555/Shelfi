import { getNetworkStateAsync, NetworkStateType, useNetworkState, type NetworkState } from 'expo-network';

const STATES = {
  ok: { type: NetworkStateType.WIFI, isConnected: true, isInternetReachable: true },
  weak: { type: NetworkStateType.WIFI, isConnected: true, isInternetReachable: false },
  none: { type: NetworkStateType.NONE, isConnected: false, isInternetReachable: false },
} satisfies Record<string, NetworkState>;

/** Tylko dla testów: stan sieci zwracany przez atrapę `expo-network` z `jest.setup.ts`. */
export function setNetwork(state: keyof typeof STATES): void {
  (getNetworkStateAsync as jest.Mock).mockImplementation(async () => STATES[state]);
  (useNetworkState as jest.Mock).mockImplementation(() => STATES[state]);
}
