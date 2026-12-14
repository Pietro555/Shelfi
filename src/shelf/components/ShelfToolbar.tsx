import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ALBUM_FORMATS, FORMAT_FILTER_LABEL } from '../albumMeta';
import {
  activeFilterCount,
  decadeLabel,
  DEFAULT_FILTER,
  filterSummary,
  SORT_LABEL,
  type ShelfDecade,
  type ShelfFilter,
  type ShelfSort,
  type ShelfView,
} from '../filterShelf';
import { useTheme } from '@/theme/ThemeProvider';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text, TextInput } from '@/ui/Text';

interface Props {
  value: ShelfFilter;
  onChange: (f: ShelfFilter) => void;
  count: number;
  /** Panel filtrów rozwinięty (stan trzyma ekran, bo nagłówek listy powstaje od nowa przy zmianie widoku). */
  expanded: boolean;
  onToggleExpanded: () => void;
  /** Gatunki obecne na półce (`genreOptions`). */
  genres: string[];
  /** Dekady obecne na półce (`decadeOptions`). */
  decades: { decades: number[]; hasNoYear: boolean };
  /** Nazwa widoku płyt (w widoku grzbietów „Półka” zamiast „Siatka”). */
  gridLabel?: string;
}

const FORMATS: { value: ShelfFilter['format']; label: string }[] = [
  { value: 'ALL', label: 'Wszystkie' },
  ...ALBUM_FORMATS.map((f) => ({ value: f, label: FORMAT_FILTER_LABEL[f] })),
];

const VIEWS: { value: ShelfView; label: string }[] = [
  { value: 'grid', label: 'Siatka' },
  { value: 'artists', label: 'Artyści' },
];

const FAVORITES: { value: 'ALL' | 'FAV'; label: string }[] = [
  { value: 'ALL', label: 'Wszystkie płyty' },
  { value: 'FAV', label: '♥ Tylko ulubione' },
];

const SORTS = (Object.keys(SORT_LABEL) as ShelfSort[]).map((value) => ({ value, label: SORT_LABEL[value] }));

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

/**
 * Widok półki, liczba płyt i zwijany panel: ulubione, format, gatunek, dekada, sortowanie.
 * Zaznaczenie zmienia tylko kolor, więc nic nie skacze.
 */
export function ShelfToolbar({
  value,
  onChange,
  count,
  expanded,
  onToggleExpanded,
  genres,
  decades,
  gridLabel = 'Siatka',
}: Props) {
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const active = activeFilterCount(value);
  const summary = filterSummary(value);
  const buttonLabel = active > 0 ? `Filtry i sortowanie (${active})` : 'Filtry i sortowanie';

  // Wybrany gatunek zostaje na liście, nawet gdy zniknął z półki – inaczej nie dałoby się go odznaczyć.
  const genreList = value.genre !== null && !genres.includes(value.genre) ? [value.genre, ...genres] : genres;
  const genreChips: { value: string | null; label: string }[] = [
    { value: null, label: 'Wszystkie' },
    ...genreList.map((g) => ({ value: g, label: g })),
  ];
  const decadeChips: { value: ShelfDecade | null; label: string }[] = [
    { value: null, label: 'Wszystkie' },
    ...decades.decades.map((d) => ({ value: d, label: decadeLabel(d) })),
    ...(decades.hasNoYear ? [{ value: 'NONE' as const, label: 'Bez roku' }] : []),
  ];

  return (
    <View style={styles.container}>
      <Chips
        options={VIEWS.map((v) => (v.value === 'grid' ? { ...v, label: gridLabel } : v))}
        selected={value.view} onSelect={(view) => onChange({ ...value, view })} />
      <View style={styles.filterRow}>
        <Pressable
          style={[styles.filterButton, active > 0 && styles.filterButtonActive]}
          onPress={onToggleExpanded}
          accessibilityRole="button"
          accessibilityLabel={buttonLabel}
          accessibilityState={{ expanded }}
        >
          <Ionicons name="options-outline" size={16} color={theme.colors.text} />
          <Text style={styles.filterButtonText}>{buttonLabel}</Text>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={theme.colors.textMuted} />
        </Pressable>
        <Text style={styles.count}>Płyt: {count}</Text>
      </View>
      {!expanded && summary !== '' ? (
        <Text style={styles.summary} numberOfLines={1}>
          {summary}
        </Text>
      ) : null}
      {expanded ? (
        <View style={styles.panel}>
          <Section label="Ulubione">
            <Chips
              options={FAVORITES}
              selected={value.favoritesOnly ? 'FAV' : 'ALL'}
              onSelect={(v) => onChange({ ...value, favoritesOnly: v === 'FAV' })}
            />
          </Section>
          <Section label="Format">
            <Chips options={FORMATS} selected={value.format} onSelect={(format) => onChange({ ...value, format })} />
          </Section>
          <Section label="Gatunek">
            {genres.length === 0 && value.genre === null ? (
              <Text style={styles.hint}>
                Brak gatunków na półce. Uzupełnisz je w Ustawieniach → „Uzupełnij dane płyt”.
              </Text>
            ) : (
              <Chips
                scroll
                options={genreChips}
                selected={value.genre}
                onSelect={(genre) => onChange({ ...value, genre })}
              />
            )}
          </Section>
          <Section label="Dekada">
            <Chips
              options={decadeChips}
              selected={value.decade}
              onSelect={(decade) => onChange({ ...value, decade })}
            />
          </Section>
          <Section label="Sortowanie">
            <Chips options={SORTS} selected={value.sort} onSelect={(sort) => onChange({ ...value, sort })} />
          </Section>
          {active > 0 ? (
            <Pressable
              style={styles.clear}
              onPress={() => onChange({ ...DEFAULT_FILTER, query: value.query, view: value.view })}
              accessibilityRole="button"
              hitSlop={8}
            >
              <Text style={styles.clearText}>Wyczyść filtry</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>{label}</Text>
      {children}
    </View>
  );
}

/** Rząd przycisków-chipów z jednym zaznaczonym. */
export function Chips<T extends string | number | null>({
  options,
  selected,
  onSelect,
  scroll = false,
}: {
  options: { value: T; label: string }[];
  selected: T;
  onSelect: (v: T) => void;
  /** Jeden poziomo przewijany rząd zamiast zawijania (długie listy, np. gatunki). */
  scroll?: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  const chips = options.map((o) => {
    const active = o.value === selected;
    return (
      <Pressable
        key={String(o.value)}
        style={[styles.chip, active && styles.chipActive]}
        onPress={() => onSelect(o.value)}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
      >
        <Text style={[styles.chipText, active && styles.chipTextActive]}>{o.label}</Text>
      </Pressable>
    );
  });
  return scroll ? (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.chipsScroll}
    >
      {chips}
    </ScrollView>
  ) : (
    <View style={styles.chips}>{chips}</View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    container: { gap: t.space(2), paddingBottom: t.space(1) },
    search: { paddingHorizontal: 12, paddingTop: 12, justifyContent: 'center' },
    searchIcon: { position: 'absolute', left: 24, zIndex: 1 },
    input: { paddingLeft: 38, borderRadius: t.radius.l },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chipsScroll: { gap: 6 },
    filterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    filterButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 6,
      paddingHorizontal: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    filterButtonActive: { borderColor: t.colors.accent },
    filterButtonText: { color: t.colors.text, fontSize: 14, fontWeight: '600' },
    summary: { color: t.colors.textMuted, fontSize: 13 },
    panel: {
      gap: t.space(3),
      padding: t.space(3),
      borderRadius: t.radius.l,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    section: { gap: t.space(1.5) },
    sectionLabel: { color: t.colors.textMuted, fontSize: 12, fontWeight: '600', textTransform: 'uppercase' },
    hint: { color: t.colors.textMuted, fontSize: 13 },
    clear: { alignSelf: 'flex-start' },
    clearText: { color: t.colors.accent, fontWeight: '600' },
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
