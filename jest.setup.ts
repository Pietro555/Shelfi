// expo-crypto jest w Jest atrapą bez implementacji; podstawiamy prawdziwe UUID z Node.
jest.mock('expo-crypto', () => ({
  randomUUID: () => jest.requireActual<typeof import('node:crypto')>('node:crypto').randomUUID(),
}));
