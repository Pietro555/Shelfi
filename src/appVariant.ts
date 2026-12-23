import Constants from 'expo-constants';

/** Czy to „Shelfi Test” (APK zbudowany z `SHELFI_VARIANT=test`, patrz app.config.js), instalowany obok zwykłej aplikacji. */
export function isTestVariant(): boolean {
  return Constants.expoConfig?.extra?.testVariant === true;
}
