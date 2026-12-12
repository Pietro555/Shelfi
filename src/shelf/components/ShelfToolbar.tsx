import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { ShelfFilter, ShelfSort, ShelfView } from '../filterShelf';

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

/** Wyszukiwanie, filtr formatu i sortowanie półki. Zaznaczenie zmienia tylko kolor, więc nic nie skacze. */
export function ShelfToolbar({ value, onChange, count }: Props) {
  return (
    <View style={styles.container}>
      <TextInput
        accessibilityLabel="Szukaj na półce"
        placeholder="Szukaj na półce"
        value={value.query}
        onChangeText={(query) => onChange({ ...value, query })}
        style={styles.input}
        clearButtonMode="while-editing"
      />
      <Chips options={VIEWS} selected={value.view} onSelect={(view) => onChange({ ...value, view })} />
      <Chips options={FORMATS} selected={value.format} onSelect={(format) => onChange({ ...value, format })} />
      <Chips options={SORTS} selected={value.sort} onSelect={(sort) => onChange({ ...value, sort })} />
      <Text style={styles.count}>Płyt: {count}</Text>
    </View>
  );
}

function Chips<T extends string>({
  options,
  selected,
  onSelect,
}: {
  options: { value: T; label: string }[];
  selected: T;
  onSelect: (v: T) => void;
}) {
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

const styles = StyleSheet.create({
  container: { gap: 8, paddingBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#fff',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2f3b4c',
  },
  chipActive: { backgroundColor: '#2f3b4c' },
  chipText: { color: '#2f3b4c' },
  chipTextActive: { color: '#fff' },
  count: { color: '#666' },
});
