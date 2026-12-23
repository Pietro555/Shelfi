import Constants from 'expo-constants';

import { isTestVariant } from '@/appVariant';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: null } }));

const constants = Constants as { expoConfig: { extra?: Record<string, unknown> } | null };

test('wariant testowy rozpoznawany po fladze z app.config.js', () => {
  constants.expoConfig = { extra: { testVariant: true } };
  expect(isTestVariant()).toBe(true);
});

test.each([null, {}, { extra: {} }])('zwykła aplikacja (%j) nie jest wariantem testowym', (expoConfig) => {
  constants.expoConfig = expoConfig;
  expect(isTestVariant()).toBe(false);
});
