import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Directory, File, Paths } from 'expo-file-system';
import { getContentUriAsync } from 'expo-file-system/legacy';
import { startActivityAsync } from 'expo-intent-launcher';
import { Platform } from 'react-native';

import { USER_AGENT } from '@/musicbrainz/client';
import { assertOnline } from '@/offline/offlineMode';

import { canInstallInApp, createApkInstaller, isStaleUpdateFile, type ApkInstaller } from './apkInstall';

const APK_MIME = 'application/vnd.android.package-archive';
/** `Intent.FLAG_GRANT_READ_URI_PERMISSION` – instalator dostaje prawo odczytu pliku. */
const FLAG_GRANT_READ_URI_PERMISSION = 1;

function updatesDir(): Directory {
  return new Directory(Paths.cache, 'updates');
}

/** Usuwa wszystkie pobrane pliki APK. */
function clearDownloadedUpdates(): void {
  if (Platform.OS !== 'android') return;
  const dir = updatesDir();
  if (dir.exists) dir.delete();
}

/**
 * Na starcie: usuwa APK już zainstalowanej (albo starszej) wersji. Plik nowszej wersji zostaje,
 * żeby po przerwanej instalacji nie pobierać go znów.
 */
export function clearStaleUpdates(currentVersion: string): void {
  if (Platform.OS !== 'android') return;
  const dir = updatesDir();
  if (!dir.exists) return;
  for (const entry of dir.list()) {
    if (!(entry instanceof File) || isStaleUpdateFile(entry.name, currentVersion)) entry.delete();
  }
}

const installer = createApkInstaller({
  clear: clearDownloadedUpdates,
  existing(fileName) {
    const file = new File(updatesDir(), fileName);
    return file.exists ? { uri: file.uri, size: file.size ?? 0 } : null;
  },
  async download(url, fileName, onProgress) {
    assertOnline();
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
