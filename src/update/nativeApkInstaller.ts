import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Directory, File, Paths } from 'expo-file-system';
import { getContentUriAsync } from 'expo-file-system/legacy';
import { startActivityAsync } from 'expo-intent-launcher';
import { Platform } from 'react-native';

import { USER_AGENT } from '@/musicbrainz/client';

import { canInstallInApp, createApkInstaller, type ApkInstaller } from './apkInstall';

const APK_MIME = 'application/vnd.android.package-archive';
/** `Intent.FLAG_GRANT_READ_URI_PERMISSION` – instalator dostaje prawo odczytu pliku. */
const FLAG_GRANT_READ_URI_PERMISSION = 1;

function updatesDir(): Directory {
  return new Directory(Paths.cache, 'updates');
}

/** Usuwa pobrane pliki APK (po instalacji aplikacja startuje od nowa, więc na starcie są już zbędne). */
export function clearDownloadedUpdates(): void {
  if (Platform.OS !== 'android') return;
  const dir = updatesDir();
  if (dir.exists) dir.delete();
}

const installer = createApkInstaller({
  clear: clearDownloadedUpdates,
  async download(url, fileName, onProgress) {
    const dir = updatesDir();
    if (!dir.exists) dir.create({ intermediates: true });
    const file = await File.downloadFileAsync(url, new File(dir, fileName), {
      idempotent: true,
      headers: { 'User-Agent': USER_AGENT },
      onProgress,
    });
    return file.uri;
  },
  contentUri: (fileUri) => getContentUriAsync(fileUri),
  async openInstaller(contentUri) {
    await startActivityAsync('android.intent.action.VIEW', {
      data: contentUri,
      type: APK_MIME,
      flags: FLAG_GRANT_READ_URI_PERMISSION,
    });
  },
});

/** Instalator z aplikacji albo `null`, gdy niedostępny (Expo Go, inny system, link bez pliku APK). */
export function apkInstallerFor(url: string): ApkInstaller | null {
  const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  return canInstallInApp(url, { os: Platform.OS, isExpoGo }) ? installer : null;
}
