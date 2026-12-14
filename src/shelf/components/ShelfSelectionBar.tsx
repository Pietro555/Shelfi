import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { parseGenres } from '@/add/parseGenres';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Button } from '@/ui/Button';
import { Text, TextInput } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

import { ALBUM_FORMATS, FORMAT_LABEL } from '../albumMeta';
import type { GenreChange } from '../bulkEdit';
import type { AlbumFormat } from '../types';

interface Props {
  /** Gatunki występujące w zaznaczonych płytach (do usuwania). */
  genres: string[];
  onFormat: (format: AlbumFormat) => void;
  onGenres: (change: GenreChange) => void;
  onDelete: () => void;
  /** Przesuwanie na półce („Moja kolejność”). */
  onMove?: () => void;
}

type Sheet = 'format' | 'genre' | null;

/** Pasek akcji na dole półki w trybie zaznaczania: Format, Gatunek, Przesuń, Usuń (z oknami wyboru). */
export function ShelfSelectionBar({ genres, onFormat, onGenres, onDelete, onMove }: Props) {
  const styles = useThemedStyles(makeStyles);
  const bottomPadding = useBottomPadding(8);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [genreText, setGenreText] = useState('');
  const close = () => setSheet(null);
  const typed = parseGenres(genreText);

  return (
    <>
      <View style={[styles.bar, bottomPadding]} testID="selection-bar">
        <BarButton icon="disc-outline" label="Format" onPress={() => setSheet('format')} />
        <BarButton
          icon="pricetags-outline"
          label="Gatunek"
          onPress={() => {
            setGenreText('');
            setSheet('genre');
          }}
        />
        {onMove ? <BarButton icon="swap-horizontal-outline" label="Przesuń" onPress={onMove} /> : null}
        <BarButton icon="trash-outline" label="Usuń" danger onPress={onDelete} />
      </View>
      <Modal visible={sheet !== null} transparent animationType="fade" onRequestClose={close}>
        <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Zamknij">
          {/* Pusty onPress: stuknięcie w okno nie zamyka go (nie dochodzi do tła). */}
          <Pressable style={styles.sheet} onPress={() => {}} accessible={false}>
            {sheet === 'format' ? (
              <>
                <Text style={styles.title}>Zmień format na</Text>
                {ALBUM_FORMATS.map((format) => (
                  <Button
                    key={format}
                    variant="secondary"
                    label={FORMAT_LABEL[format]}
                    onPress={() => {
                      close();
                      onFormat(format);
                    }}
                  />
                ))}
                <Text style={styles.hint}>CD i Inne nie mają obrotów, koloru płyty ani stron A/B.</Text>
              </>
            ) : sheet === 'genre' ? (
              <>
                <Text style={styles.title}>Gatunki</Text>
                <TextInput
                  accessibilityLabel="Gatunki"
                  placeholder="np. rock, pop"
                  value={genreText}
                  onChangeText={setGenreText}
                  autoFocus
                />
                <View style={styles.row}>
                  <Button
                    style={styles.grow}
                    label="Dodaj"
                    disabled={typed.length === 0}
                    onPress={() => {
                      close();
                      onGenres({ add: typed });
                    }}
                  />
                  <Button
                    style={styles.grow}
                    variant="secondary"
                    label="Zastąp"
                    accessibilityLabel="Zastąp gatunki"
                    onPress={() => {
                      close();
                      onGenres({ replace: typed });
                    }}
                  />
                </View>
                <Text style={styles.hint}>
                  Maks. 3 gatunki na płytę. „Zastąp” z pustym polem usuwa wszystkie gatunki.
                </Text>
                {genres.length > 0 ? (
                  <>
                    <Text style={styles.subtitle}>Usuń z zaznaczonych</Text>
                    <ScrollView contentContainerStyle={styles.chips} style={styles.chipsBox}>
                      {genres.map((genre) => (
                        <Pressable
                          key={genre}
                          style={styles.chip}
                          accessibilityRole="button"
                          accessibilityLabel={`Usuń gatunek ${genre}`}
                          onPress={() => {
                            close();
                            onGenres({ remove: genre });
                          }}
                        >
                          <Ionicons name="close" size={14} style={styles.chipIcon} />
                          <Text style={styles.chipText}>{genre}</Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </>
                ) : null}
              </>
            ) : null}
            <Button variant="secondary" label="Anuluj" onPress={close} />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

/** Pasek przesuwania: stuknięta płyta wskazuje miejsce, „Na koniec” stawia płyty za ostatnią. */
export function ShelfMoveBar({ count, onEnd, onCancel }: { count: number; onEnd: () => void; onCancel: () => void }) {
  const styles = useThemedStyles(makeStyles);
  const bottomPadding = useBottomPadding(8);
  return (
    <View style={[styles.moveBar, bottomPadding]} testID="move-bar">
      <Text style={styles.moveText}>
        {count === 1 ? 'Stuknij płytę, przed którą ma stanąć' : 'Stuknij płytę, przed którą mają stanąć'}
      </Text>
      <View style={styles.row}>
        <Button style={styles.grow} variant="secondary" label="Na koniec" onPress={onEnd} />
        <Button style={styles.grow} variant="secondary" label="Anuluj" accessibilityLabel="Anuluj przesuwanie" onPress={onCancel} />
      </View>
    </View>
  );
}

function BarButton({
  icon,
  label,
  onPress,
  danger = false,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      style={({ pressed }) => [styles.barButton, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={22} style={danger ? styles.danger : styles.barIcon} />
      <Text style={[styles.barLabel, danger && styles.danger]}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    moveBar: {
      paddingTop: 10,
      paddingHorizontal: 12,
      gap: 8,
      borderTopWidth: 1,
      borderTopColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    moveText: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
    barButton: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 4 },
    pressed: { opacity: 0.6 },
    barIcon: { color: t.colors.text },
    barLabel: { fontSize: 13, fontWeight: '600' },
    danger: { color: t.colors.danger },
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 24 },
    sheet: { backgroundColor: t.colors.surface, borderRadius: t.radius.l, padding: 16, gap: 10 },
    title: { fontSize: 18, fontWeight: '700' },
    subtitle: { fontSize: 15, fontWeight: '600', marginTop: 4 },
    hint: { color: t.colors.textMuted, fontSize: 13 },
    row: { flexDirection: 'row', gap: 10 },
    grow: { flex: 1 },
    chipsBox: { maxHeight: 160 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surfaceAlt,
    },
    chipIcon: { color: t.colors.textMuted },
    chipText: { fontSize: 14 },
  });
