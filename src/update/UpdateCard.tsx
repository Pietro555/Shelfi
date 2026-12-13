import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { APP_VERSION } from '@/appVersion';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

import { updateKvStore } from './kvStore';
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

/** Ustawienia → O aplikacji: nowa wersja z przyciskiem „Pobierz” i ręczne sprawdzenie. */
export function UpdateCard({
  check = defaultCheck,
  openUrl = defaultOpenUrl,
}: {
  check?: () => Promise<UpdateCheckResult>;
  openUrl?: (url: string) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const update = useAvailableUpdate();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const onCheck = async () => {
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

  return (
    <View style={styles.box}>
      {update ? (
        <>
          <Text style={styles.title}>Dostępna wersja {update.version}</Text>
          <Text style={styles.small}>
            Pobierz plik i zainstaluj go na obecną aplikację – półka i ustawienia zostaną.
          </Text>
          <Button
            label="Pobierz"
            icon="download-outline"
            accessibilityLabel={`Pobierz wersję ${update.version}`}
            onPress={() => openUrl(update.url)}
          />
        </>
      ) : null}
      <Button
        label="Sprawdź aktualizacje"
        variant="secondary"
        icon="refresh-outline"
        busy={busy}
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
