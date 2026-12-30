import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { normalizeBarcode } from '@/barcode/normalize';
import { useKeyboardAwareScroll } from '@/keyboard/useKeyboardAwareScroll';
import { AlbumCover } from '@/shelf/components/AlbumCover';
import { DISC_COLORS } from '@/disc/discColors';
import { FORMAT_LABEL } from '@/shelf/albumMeta';
import type { AlbumFormat, DiscColor, VinylSpeed } from '@/shelf/types';
import { shrinkPhoto } from '@/covers/shrinkPhoto';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text, TextInput } from '@/ui/Text';

export interface AlbumFormValues {
  title: string;
  artistName: string;
  year: string;
  label: string;
  format: AlbumFormat;
  tracksText: string;
  notes: string;
  coverUri: string | null;
  /** Kolor winylu; null = czarny. Zapisywany tylko dla winyli. */
  discColor: DiscColor | null;
  /** Obroty winyla; null = nie wiadomo. Zapisywane tylko dla winyli. */
  speed: VinylSpeed | null;
  /** Obroty zgadnięte z MusicBrainz i jeszcze nie wybrane w formularzu. */
  speedGuessed: boolean;
  /** Gatunki oddzielone przecinkami; null = płyta bez sprawdzonych gatunków i pole nietknięte. */
  genres: string | null;
  catalogNumber: string;
  /** Kraj wydania: nazwa po polsku (zapisywana jako kod MB, gdy go znamy) albo dowolny tekst. */
  country: string;
  /** Kod kreskowy (EAN-13/UPC-A); po nim skaner rozpoznaje płytę z półki. */
  barcode: string;
}

interface Props {
  initial?: Partial<AlbumFormValues>;
  onSubmit: (values: AlbumFormValues) => void;
  submitLabel: string;
  /** Gdy false, pole artysty jest tylko do odczytu (albumy z MusicBrainz). */
  artistEditable?: boolean;
  pickImage?: () => Promise<string | null>;
  takePhoto?: () => Promise<string | null>;
}

type Errors = Partial<Record<'title' | 'artistName' | 'year' | 'barcode', string>>;

const EMPTY: AlbumFormValues = {
  title: '',
  artistName: '',
  year: '',
  label: '',
  format: 'CD',
  tracksText: '',
  notes: '',
  coverUri: null,
  discColor: null,
  speed: null,
  speedGuessed: false,
  genres: '',
  catalogNumber: '',
  country: '',
  barcode: '',
};

const FORMATS: AlbumFormat[] = ['CD', 'VINYL', 'OTHER'];
const SPEEDS: { value: VinylSpeed | null; label: string; a11y: string }[] = [
  { value: 33, label: '33', a11y: '33 obr./min' },
  { value: 45, label: '45', a11y: '45 obr./min' },
  { value: 78, label: '78', a11y: '78 obr./min' },
  { value: null, label: 'Nie wiem', a11y: 'Obroty nieznane' },
];

async function pickFromLibrary(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.8,
  });
  return result.canceled || !result.assets[0] ? null : shrinkPhoto(result.assets[0]);
}

/** Zdjęcie okładki aparatem, od razu przycięte do kwadratu. Bez zgody na aparat – komunikat i `null`. */
async function takePhotoWithCamera(): Promise<string | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    Alert.alert('Brak dostępu do aparatu', 'Zezwól Shelfi na używanie aparatu w ustawieniach telefonu.');
    return null;
  }
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.8,
  });
  return result.canceled || !result.assets[0] ? null : shrinkPhoto(result.assets[0]);
}

/** `initialBarcode`: nietkniętego kodu nie sprawdzamy, bo MusicBrainz miewa nietypowe. */
export function validateAlbumForm(v: AlbumFormValues, initialBarcode = ''): Errors {
  const errors: Errors = {};
  if (!v.title.trim()) errors.title = 'Podaj tytuł';
  if (!v.artistName.trim()) errors.artistName = 'Podaj artystę';
  const year = v.year.trim();
  if (year && !(/^\d{4}$/.test(year) && Number(year) >= 1900 && Number(year) <= 2100))
    errors.year = 'Nieprawidłowy rok';
  if (v.barcode.trim() && v.barcode !== initialBarcode && !normalizeBarcode(v.barcode))
    errors.barcode = 'Nieprawidłowy kod – sprawdź cyfry (12 lub 13)';
  return errors;
}

/** Formularz ręcznego dodania i edycji albumu. */
export function AlbumForm({
  initial,
  onSubmit,
  submitLabel,
  artistEditable = true,
  pickImage = pickFromLibrary,
  takePhoto = takePhotoWithCamera,
}: Props) {
  const styles = useThemedStyles(makeStyles);
  const [values, setValues] = useState<AlbumFormValues>({
    ...EMPTY,
    ...initial,
  });
  const [errors, setErrors] = useState<Errors>({});
  // Dolny margines na pasek nawigacji systemu, żeby przycisk zapisu nie był zasłonięty.
  const { bottom } = useSafeAreaInsets();
  // Klawiatura zasłania dół ekranu (Android edge-to-edge): miejsce pod treścią i przewijanie do pola z kursorem.
  const { scrollRef, keyboardHeight, reveal: onFocus, scrollProps } = useKeyboardAwareScroll();
  const set = <K extends keyof AlbumFormValues>(key: K, value: AlbumFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const submit = () => {
    const found = validateAlbumForm(values, initial?.barcode);
    setErrors(found);
    if (Object.keys(found).length === 0) {
      onSubmit({
        ...values,
        title: values.title.trim(),
        artistName: values.artistName.trim(),
        year: values.year.trim(),
      });
    }
  };

  return (
    <ScrollView
      testID="album-form"
      ref={scrollRef}
      {...scrollProps}
      contentContainerStyle={[styles.content, { paddingBottom: 16 + Math.max(bottom, keyboardHeight) }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.coverRow}>
        <AlbumCover title={values.title || 'Okładka'} coverPath={values.coverUri} size={96} />
        <View style={styles.coverButtons}>
          <Pressable
            style={styles.secondary}
            accessibilityRole="button"
            onPress={async () => {
              const uri = await pickImage();
              if (uri) set('coverUri', uri);
            }}
          >
            <Text>Wybierz okładkę</Text>
          </Pressable>
          <Pressable
            style={styles.secondary}
            accessibilityRole="button"
            onPress={async () => {
              const uri = await takePhoto();
              if (uri) set('coverUri', uri);
            }}
          >
            <Text>Zrób zdjęcie</Text>
          </Pressable>
          {values.coverUri ? (
            <Pressable style={styles.secondary} accessibilityRole="button" onPress={() => set('coverUri', null)}>
              <Text>Usuń okładkę</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <Field
        onFocus={onFocus}
        label="Tytuł"
        value={values.title}
        onChange={(t) => set('title', t)}
        error={errors.title}
      />
      <Field
        onFocus={onFocus}
        label="Artysta"
        value={values.artistName}
        onChange={(t) => set('artistName', t)}
        error={errors.artistName}
        editable={artistEditable}
      />
      <Field
        onFocus={onFocus}
        label="Rok"
        value={values.year}
        onChange={(t) => set('year', t)}
        error={errors.year}
        keyboardType="number-pad"
      />
      <Field onFocus={onFocus} label="Wytwórnia" value={values.label} onChange={(t) => set('label', t)} />
      <Field
        onFocus={onFocus}
        label="Numer katalogowy"
        value={values.catalogNumber}
        onChange={(t) => set('catalogNumber', t)}
      />
      <Field onFocus={onFocus} label="Kraj wydania" value={values.country} onChange={(t) => set('country', t)} />
      <Field
        onFocus={onFocus}
        label="Kod kreskowy"
        hint="Po nim skaner rozpozna, że masz już tę płytę."
        value={values.barcode}
        onChange={(t) => set('barcode', t)}
        error={errors.barcode}
        keyboardType="number-pad"
      />
      <Field
        onFocus={onFocus}
        label="Gatunki (oddziel przecinkami, maks. 3)"
        value={values.genres ?? ''}
        onChange={(t) => set('genres', t)}
      />

      <Text style={styles.label}>Format</Text>
      <View style={styles.formatRow}>
        {FORMATS.map((f) => (
          <Pressable
            key={f}
            accessibilityRole="radio"
            accessibilityLabel={FORMAT_LABEL[f]}
            accessibilityState={{ selected: values.format === f }}
            style={[styles.formatOption, values.format === f && styles.formatSelected]}
            onPress={() => set('format', f)}
          >
            <Text style={values.format === f ? styles.formatSelectedText : undefined}>{FORMAT_LABEL[f]}</Text>
          </Pressable>
        ))}
      </View>
      {values.format === 'OTHER' ? <Text style={styles.hint}>Np. wydanie cyfrowe, kaseta, DVD</Text> : null}

      {values.format === 'VINYL' ? (
        <>
          <Text style={styles.label}>Kolor płyty</Text>
          <View style={styles.swatchRow} accessibilityRole="radiogroup">
            {DISC_COLORS.map((c) => {
              const selected = (values.discColor ?? 'black') === c.id;
              return (
                <Pressable
                  key={c.id}
                  accessibilityRole="radio"
                  accessibilityLabel={c.label}
                  accessibilityState={{ checked: selected }}
                  hitSlop={4}
                  style={[styles.swatchRing, selected && styles.swatchSelected]}
                  onPress={() => set('discColor', c.id)}
                >
                  <View style={[styles.swatch, { backgroundColor: c.id === 'marbled' ? '#9B6FA8' : c.fill }]} />
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>Obroty</Text>
          <View style={styles.formatRow} accessibilityRole="radiogroup">
            {SPEEDS.map((sp) => {
              const selected = values.speed === sp.value;
              return (
                <Pressable
                  key={sp.label}
                  accessibilityRole="radio"
                  accessibilityLabel={sp.a11y}
                  accessibilityState={{ selected }}
                  style={[styles.formatOption, selected && styles.formatSelected]}
                  onPress={() => setValues((v) => ({ ...v, speed: sp.value, speedGuessed: false }))}
                >
                  <Text style={selected ? styles.formatSelectedText : undefined}>{sp.label}</Text>
                </Pressable>
              );
            })}
          </View>
          {values.speedGuessed && values.speed != null ? (
            <Text style={styles.hint}>Obroty szacowane z danych MusicBrainz – mogą być nieprawidłowe.</Text>
          ) : null}
        </>
      ) : null}

      <Field
        onFocus={onFocus}
        label="Utwory (jeden w linii)"
        hint={
          'Składanka: „Artysta | Tytuł”. ' +
          (values.format === 'VINYL'
            ? 'Opcjonalnie czas na końcu, np. „Intro 3:05”. Strony: linia „Strona A”, „Strona B” przed utworami.'
            : 'Opcjonalnie czas na końcu, np. „Intro 3:05”. Kolejna płyta: linia „Płyta 2”.')
        }
        value={values.tracksText}
        onChange={(t) => set('tracksText', t)}
        multiline
      />
      <Field onFocus={onFocus} label="Notatki" value={values.notes} onChange={(t) => set('notes', t)} multiline />

      {Object.keys(errors).length > 0 ? (
        <Text style={styles.error}>Popraw pola oznaczone na czerwono</Text>
      ) : null}
      <Pressable style={styles.primary} onPress={submit} accessibilityRole="button">
        <Text style={styles.primaryText}>{submitLabel}</Text>
      </Pressable>
    </ScrollView>
  );
}

function Field(props: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  error?: string;
  hint?: string;
  multiline?: boolean;
  editable?: boolean;
  keyboardType?: 'default' | 'number-pad';
  onFocus?: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>
      <TextInput
        accessibilityLabel={props.label}
        value={props.value}
        onChangeText={props.onChange}
        multiline={props.multiline}
        editable={props.editable ?? true}
        keyboardType={props.keyboardType ?? 'default'}
        onFocus={props.onFocus}
        style={[props.multiline && styles.multiline, props.editable === false && styles.readOnly]}
      />
      {props.hint ? <Text style={styles.hint}>{props.hint}</Text> : null}
      {props.error ? <Text style={styles.error}>{props.error}</Text> : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: 16, gap: 12 },
    coverRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
    coverButtons: { gap: 8 },
    field: { gap: 4 },
    label: { fontWeight: '600' },
    // Limit wysokości: długa lista utworów przewija się wewnątrz pola, a całe pole mieści się nad klawiaturą.
    multiline: { minHeight: 100, maxHeight: 200, textAlignVertical: 'top' },
    readOnly: { backgroundColor: t.colors.surfaceAlt, color: t.colors.textMuted },
    hint: { color: t.colors.textMuted, fontSize: 12 },
    error: { color: t.colors.danger },
    formatRow: { flexDirection: 'row', gap: 8 },
    swatchRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    swatchRing: { padding: 3, borderRadius: 18, borderWidth: 2, borderColor: 'transparent' },
    swatchSelected: { borderColor: t.colors.accent },
    swatch: {
      width: 26,
      height: 26,
      borderRadius: 13,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.colors.border,
    },
    formatOption: {
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    formatSelected: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
    formatSelectedText: { color: t.colors.onPrimary },
    secondary: {
      minHeight: 48,
      paddingVertical: 12,
      paddingHorizontal: 20,
      borderRadius: t.radius.m,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primary: {
      flexGrow: 1,
      minHeight: 48,
      paddingVertical: 12,
      paddingHorizontal: 20,
      borderRadius: t.radius.m,
      backgroundColor: t.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryText: { color: t.colors.onPrimary, fontWeight: '600', fontSize: 16 },
  });
