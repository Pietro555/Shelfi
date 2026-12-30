import { Stack } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { useExtrasPending } from '@/enrich/extrasQueue';
import { fillAllRunner, useFillAll } from '@/enrich/fillAll';
import { fillAllDeps } from '@/enrich/services';
import { OfflineBanner } from '@/offline/OfflineBanner';
import { useOfflineMode } from '@/offline/offlineMode';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { ActionMessage } from '@/ui/ActionMessage';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

const ITEMS = [
  'okładki i zdjęcia płyt (Cover Art Archive)',
  'numer katalogowy i kraj wydania',
  'wykonawcy utworów na składankach',
  'strony i obroty winyli',
  'gatunki oraz linki do Spotify i YouTube',
  'opisy i zdjęcia artystów (Wikipedia)',
];

/** Uzupełnianie brakujących danych płyt z internetu: jeden przycisk na wszystko, z postępem i przerwaniem. */
export default function EnrichScreen() {
  const styles = useThemedStyles(makeStyles);
  const bottomPadding = useBottomPadding(16);
  const db = useDb();
  const { running, stopping, progress, message } = useFillAll();
  const pending = useExtrasPending();
  // Wszystko tu wymaga internetu, więc w trybie offline przycisk jest wyłączony.
  const [offline] = useOfflineMode();

  return (
    <ScrollView contentContainerStyle={[styles.content, bottomPadding]}>
      <Stack.Screen options={{ title: 'Uzupełnij dane płyt' }} />
      <OfflineBanner text="Tryb offline: uzupełnianie danych z internetu jest wyłączone." />
      <View style={styles.card}>
        <Text style={styles.text}>
          Pobiera z internetu to, czego brakuje płytom z MusicBrainz, które są już na półce:
        </Text>
        <View>
          {ITEMS.map((item) => (
            <Text key={item} style={styles.text}>
              • {item}
            </Text>
          ))}
        </View>
        <Text style={styles.text}>
          Trwa to kilka sekund na płytę. Możesz wyjść z tego ekranu i dalej używać aplikacji, ale jej nie zamykaj.
        </Text>
        {running ? (
          <>
            <Text accessibilityLiveRegion="polite">
              {stopping
                ? 'Kończę bieżącą płytę…'
                : progress
                  ? `${progress.label}: ${progress.done} z ${progress.total}`
                  : 'Sprawdzam, czego brakuje…'}
            </Text>
            <Button
              label="Przerwij"
              icon="stop-circle-outline"
              variant="secondary"
              disabled={stopping}
              onPress={fillAllRunner.stop}
            />
          </>
        ) : (
          <Button
            label="Uzupełnij wszystko"
            icon="cloud-download-outline"
            disabled={offline}
            onPress={() => void fillAllRunner.start(db, fillAllDeps)}
          />
        )}
        <ActionMessage text={message} />
      </View>
      {pending > 0 ? (
        <Text style={styles.text}>
          Płyty dodane z listy skanów uzupełniają się same w tle. Czeka jeszcze: {pending}.
        </Text>
      ) : null}
    </ScrollView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: 16, gap: 12 },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.l,
      borderWidth: 1,
      borderColor: t.colors.border,
      padding: 16,
      gap: 10,
    },
    text: { color: t.colors.textMuted, lineHeight: 20 },
  });
