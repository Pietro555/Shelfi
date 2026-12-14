import { StyleSheet, View } from 'react-native';

import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

interface Props {
  message: string;
  /** Udostępnienie kopii bazy sprzed migracji; `null`, gdy kopii nie ma. */
  onShareSnapshot: (() => void) | null;
}

/** Ekran, gdy półki nie da się otworzyć (np. nieudana migracja po aktualizacji). */
export function DbErrorView({ message, onShareSnapshot }: Props) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.center}>
      <Text style={styles.title}>Nie udało się otworzyć półki</Text>
      <Text style={styles.message}>{message}</Text>
      {onShareSnapshot ? (
        <>
          <Text style={styles.message}>
            Kolekcja sprzed aktualizacji jest zachowana. Zapisz jej kopię, zanim zainstalujesz poprawioną wersję.
          </Text>
          <Button label="Udostępnij kopię sprzed aktualizacji" icon="share-outline" onPress={onShareSnapshot} />
        </>
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      padding: 24,
      backgroundColor: t.colors.background,
    },
    title: { fontSize: 18, fontWeight: '600' },
    message: { color: t.colors.textMuted, textAlign: 'center' },
  });
