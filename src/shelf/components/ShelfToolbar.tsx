import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ShelfFilter, ShelfSort, ShelfView } from '../filterShelf';
import { useTheme } from '@/theme/ThemeProvider';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text, TextInput } from '@/ui/Text';

interface Props {
  value: ShelfFilter;
  onChange: (f: ShelfFilter) => void;
  count: number;
}

const FORMATS: { value: ShelfFilter['format']; label: string }[] = [
  { value: 'ALL', label: 'Wszystkie' },
  { value: 'CD', label: 'CD' },
  { value: 'VINYL', label: 'Winyle' },
];

const VIEWS: { value: ShelfView; label: string }[] = [
  { value: 'grid', label: 'Siatka' },
  { value: 'artists', label: 'Artyści' },
];

const SORTS: { value: ShelfSort; label: string }[] = [
  { value: 'artist', label: 'Artysta' },
  { value: 'title', label: 'Tytuł' },
  { value: 'year', label: 'Rok' },
  { value: 'added', label: 'Ostatnio dodane' },
];

/**
 * Pole wyszukiwania półki. Stoi nad listą, a nie w jej nagłówku: przełączenie widoku podmienia listę,
 * a pole w nagłówku byłoby wtedy tworzone od nowa i zamykałoby klawiaturę.
 */
export function ShelfSearch({ query, onChange }: { query: string; onChange: (query: string) => void }) {
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  return (
    <View style={styles.search}>
      <Ionicons name="search" size={18} color={theme.colors.textMuted} style={styles.searchIcon} />
      <TextInput
        accessibilityLabel="Szukaj na półce"
        placeholder="Szukaj na półce"
        value={query}
        onChangeText={onChange}
        style={styles.input}
        clearButtonMode="while-editing"
      />
    </View>
  );
}

/** Widok, filtr formatu i sortowanie półki. Zaznaczenie zmienia tylko kolor, więc nic nie skacze. */
export function ShelfToolbar({ value, onChange, count }: Props) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.container}>
      <Chips options={VIEWS} selected={value.view} onSelect={(view) => onChange({ ...value, view })} />
      <Chips options={FORMATS} selected={value.format} onSelect={(format) => onChange({ ...value, format })} />
      <Chips options={SORTS} selected={value.sort} onSelect={(sort) => onChange({ ...value, sort })} />
      <Text style={styles.count}>Płyt: {count}</Text>
    </View>
  );
}

/** Rząd przycisków-chipów z jednym zaznaczonym. */
export function Chips<T extends string>({
  options,
  selected,
  onSelect,
}: {
  options: { value: T; label: string }[];
  selected: T;
  onSelect: (v: T) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const active = o.value === selected;
        return (
          <Pressable
            key={o.value}
            style={[styles.chip, active && styles.chipActive]}
            onPress={() => onSelect(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    container: { gap: t.space(2), paddingBottom: t.space(1) },
    search: { paddingHorizontal: 12, paddingTop: 12, justifyContent: 'center' },
    searchIcon: { position: 'absolute', left: 24, zIndex: 1 },
    input: { paddingLeft: 38, borderRadius: t.radius.l },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chip: {
      paddingVertical: 6,
      paddingHorizontal: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    chipActive: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
    chipText: { color: t.colors.text, fontSize: 14 },
    chipTextActive: { color: t.colors.onPrimary, fontWeight: '600' },
    count: { color: t.colors.textMuted, fontSize: 13 },
  });
