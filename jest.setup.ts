// expo-crypto jest w Jest atrapą bez implementacji; podstawiamy prawdziwe UUID z Node.
jest.mock('expo-crypto', () => ({
  randomUUID: () => jest.requireActual<typeof import('node:crypto')>('node:crypto').randomUUID(),
}));

// Bez SafeAreaProvider useSafeAreaInsets rzuca wyjątek; oficjalna atrapa daje zerowe wcięcia.
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
