import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { isTestVariant } from '@/appVariant';
import { APP_VERSION } from '@/appVersion';
import { OFFLINE_MESSAGE, useOfflineMode } from '@/offline/offlineMode';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { ActionMessage } from '@/ui/ActionMessage';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

import { ApkInstallError, type ApkInstaller } from './apkInstall';
import { updateKvStore } from './kvStore';
import { apkInstallerFor } from './nativeApkInstaller';
import { checkForUpdate, type UpdateCheckResult } from './updateCheck';
import { setUpdate, useAvailableUpdate } from './updateState';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    box: { gap: t.space(2), marginTop: t.space(2) },
    title: { color: t.colors.text, fontSize: 15, fontWeight: '600' },
    small: { color: t.colors.textMuted, fontSize: 13, lineHeight: 18 },
  });

const defaultCheck = () => checkForUpdate({ store: updateKvStore(), currentVersion: APP_VERSION, force: true });
const defaultOpenUrl = (url: string) => void Linking.openURL(url).catch(() => {});

type InstallState =
  | { status: 'idle' }
  | { status: 'downloading'; progress: number | null }
  | { status: 'opened' }
  | { status: 'error'; stage: 'download' | 'install' };

const INSTALL_ERROR = {
  download: 'Nie udało się pobrać pliku. Sprawdź internet albo pobierz w przeglądarce.',
  install:
    'Nie udało się otworzyć instalatora. Spróbuj ponownie (plik jest już pobrany) albo pobierz go w przeglądarce.',
} as const;

function installText(state: InstallState): string | null {
  switch (state.status) {
    case 'downloading':
      return state.progress === null ? 'Pobieram…' : `Pobieram… ${Math.round(state.progress * 100)}%`;
    case 'opened':
      return 'Otwarto instalator Androida. Jeśli Android zapyta, zezwól na instalację z Shelfi.';
    case 'error':
      return INSTALL_ERROR[state.stage];
    default:
      return null;
  }
}

/**
 * Ustawienia → O aplikacji: nowa wersja i ręczne sprawdzenie. W zainstalowanym APK „Pobierz i zainstaluj”
 * pobiera plik w aplikacji i otwiera instalator; w Expo Go (i przy błędzie) zostaje link w przeglądarce.
 * „Shelfi Test” pokazuje tylko informację, bo wydania dotyczą zwykłej aplikacji.
 */
export function UpdateCard({
  check = defaultCheck,
  openUrl = defaultOpenUrl,
  installerFor = apkInstallerFor,
  testVariant = isTestVariant(),
}: {
  check?: () => Promise<UpdateCheckResult>;
  openUrl?: (url: string) => void;
  installerFor?: (url: string) => ApkInstaller | null;
  testVariant?: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  const update = useAvailableUpdate();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [install, setInstall] = useState<InstallState>({ status: 'idle' });
  const installer = update ? installerFor(update.url) : null;
  const downloading = install.status === 'downloading';
  const [offline] = useOfflineMode();

  const onInstall = async () => {
    if (!update || !installer) return;
    if (offline) {
      setMessage(OFFLINE_MESSAGE);
      return;
    }
    setInstall({ status: 'downloading', progress: 0 });
    try {
      await installer.downloadAndInstall(update, (progress) => setInstall({ status: 'downloading', progress }));
      setInstall({ status: 'opened' });
    } catch (e) {
      setInstall({ status: 'error', stage: e instanceof ApkInstallError ? e.stage : 'download' });
    }
  };

  const onCheck = async () => {
    if (offline) {
      setMessage(OFFLINE_MESSAGE);
      return;
    }
    setBusy(true);
    setMessage(null);
    const result = await check().catch((): UpdateCheckResult => ({ status: 'error' }));
    setBusy(false);
    if (result.status === 'available') setUpdate(result.release);
    else if (result.status === 'none') {
      setUpdate(null);
      setMessage('Masz najnowszą wersję');
    } else setMessage('Nie udało się sprawdzić. Spróbuj później.');
  };

  if (testVariant) {
    return (
      <View style={styles.box}>
        <Text style={styles.small}>
          Wersja testowa: osobna aplikacja z własną półką, bez aktualizacji. Nowszą pobierz z GitHub Actions.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.box}>
      {update ? (
        <>
          <Text style={styles.title}>Dostępna wersja {update.version}</Text>
          <Text style={styles.small}>
            Pobierz plik i zainstaluj go na obecną aplikację – półka i ustawienia zostaną.
          </Text>
          {installer ? (
            <>
              <Button
                label="Pobierz i zainstaluj"
                icon="download-outline"
                busy={downloading}
                accessibilityLabel={downloading ? 'Pobieram…' : `Pobierz i zainstaluj wersję ${update.version}`}
                onPress={() => void onInstall()}
              />
              <ActionMessage text={installText(install)} />
              {install.status === 'error' ? (
                <Button
                  label="Pobierz w przeglądarce"
                  variant="secondary"
                  icon="open-outline"
                  accessibilityLabel="Pobierz w przeglądarce"
                  onPress={() => openUrl(update.url)}
                />
              ) : null}
            </>
          ) : (
            <Button
              label="Pobierz"
              icon="download-outline"
              accessibilityLabel={`Pobierz wersję ${update.version}`}
              onPress={() => openUrl(update.url)}
            />
          )}
        </>
      ) : null}
      <Button
        label="Sprawdź aktualizacje"
        variant="secondary"
        icon="refresh-outline"
        busy={busy}
        disabled={downloading}
        accessibilityLabel={busy ? 'Sprawdzam…' : 'Sprawdź aktualizacje'}
        onPress={() => void onCheck()}
      />
      {message ? (
        <Text style={styles.small} accessibilityLiveRegion="polite">
          {message}
        </Text>
      ) : null}
    </View>
  );
}
