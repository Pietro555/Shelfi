// expo-crypto jest w Jest atrapą bez implementacji; podstawiamy prawdziwe UUID z Node.
jest.mock('expo-crypto', () => ({
  randomUUID: () => jest.requireActual<typeof import('node:crypto')>('node:crypto').randomUUID(),
}));

// Bez SafeAreaProvider useSafeAreaInsets rzuca wyjątek; oficjalna atrapa daje zerowe wcięcia.
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

// Domyślnie telefon ma internet; test braku połączenia podmienia stan przez `setNetwork` z `@/offline/testing/network`.
jest.mock('expo-network', () => ({
  NetworkStateType: { NONE: 'NONE', UNKNOWN: 'UNKNOWN', WIFI: 'WIFI' },
  getNetworkStateAsync: jest.fn(async () => ({ type: 'WIFI', isConnected: true, isInternetReachable: true })),
  useNetworkState: jest.fn(() => ({ type: 'WIFI', isConnected: true, isInternetReachable: true })),
}));
