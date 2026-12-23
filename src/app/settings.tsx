import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { COPYRIGHT, DATA_SOURCES } from '@/appInfo';
import { APP_VERSION } from '@/appVersion';
import { refreshBackupReminder, requestNotificationPermission } from '@/backupReminder/notifications';
import { ReminderSettingsCard } from '@/backupReminder/ReminderSettingsCard';
import { reminderStore } from '@/backupReminder/reminderStore';
import { useDb } from '@/db/DbProvider';
import { useDevMode, useSecretTaps } from '@/devTools/devMode';
import { useOfflineMode } from '@/offline/offlineMode';
import { SHELF_STYLE_LABELS, type ShelfStyle, useShelfStyle } from '@/shelf/shelfStyle';
import { useSoundLevel } from '@/sound/soundLevel';
import { SOUND_LEVEL_HINTS, SOUND_LEVEL_LABELS, SOUND_LEVELS, type SoundLevel } from '@/sound/sounds';
import { useTheme, useThemeChoice } from '@/theme/ThemeProvider';
import { THEME_LABELS, THEMES, type Theme, type ThemeChoice } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';
import { UpdateCard } from '@/update/UpdateCard';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: t.space(4), gap: t.space(2) },
    section: {
      color: t.colors.textMuted,
      fontSize: 13,
      fontWeight: '600',
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      marginTop: t.space(4),
      marginLeft: t.space(1),
    },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.l,
      borderWidth: 1,
      borderColor: t.colors.border,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space(3),
      paddingHorizontal: t.space(4),
      minHeight: 52,
    },
    divider: { borderTopWidth: 1, borderTopColor: t.colors.border },
    label: { flex: 1, color: t.colors.text, fontSize: 16 },
    labelBox: { flex: 1, paddingVertical: t.space(2) },
    labelText: { color: t.colors.text, fontSize: 16 },
    hint: { color: t.colors.textMuted, fontSize: 13 },
    swatch: {
      width: 28,
      height: 28,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: t.colors.border,
      overflow: 'hidden',
    },
    about: { padding: t.space(4), gap: t.space(2) },
    aboutTitle: { color: t.colors.text, fontSize: 16, fontWeight: '600' },
    small: { color: t.colors.textMuted, fontSize: 13, lineHeight: 18 },
  });

const CHOICES: ThemeChoice[] = ['auto', 'light', 'dark', 'pink'];

const SHELF_STYLES: { value: ShelfStyle; icon: React.ComponentProps<typeof Ionicons>['name']; hint: string }[] = [
  { value: 'basic', icon: 'grid-outline', hint: 'Okładki albo lista' },
  { value: 'spines', icon: 'library-outline', hint: 'Grzbiety płyt na deskach' },
];

const SOUND_ICONS: Record<SoundLevel, React.ComponentProps<typeof Ionicons>['name']> = {
  off: 'volume-mute-outline',
  scanner: 'barcode-outline',
  all: 'volume-high-outline',
};

/** Ustawienia: motyw, widok półki, dźwięki, kopia zapasowa, statystyki, pamięć, przypomnienie o kopii, wersja aplikacji i aktualizacje. */
export default function SettingsScreen() {
  const theme = useTheme();
  const [choice, setChoice] = useThemeChoice();
  const styles = useThemedStyles(makeStyles);
  const bottomPadding = useBottomPadding(16);
  const db = useDb();
  const store = useMemo(() => (Platform.OS === 'web' ? null : reminderStore()), []);
  const [shelfStyle, setShelfStyle] = useShelfStyle();
  const [soundLevel, setSoundLevel] = useSoundLevel();
  const [offline, setOffline] = useOfflineMode();
  const [devMode, setDevMode] = useDevMode();
  const onVersionPress = useSecretTaps(() => setDevMode(true));

  return (
    <ScrollView contentContainerStyle={[styles.content, bottomPadding]}>
      <Text style={styles.section}>Wygląd</Text>
      <View style={styles.card} accessibilityRole="radiogroup">
        {CHOICES.map((c, i) => {
          const selected = c === choice;
          return (
            <Pressable
              key={c}
              style={[styles.row, i > 0 && styles.divider]}
              onPress={() => setChoice(c)}
              accessibilityRole="radio"
              accessibilityLabel={THEME_LABELS[c]}
              accessibilityState={{ checked: selected }}
            >
              <Swatch choice={c} style={styles.swatch} />
              <Text style={styles.label}>{THEME_LABELS[c]}</Text>
              {selected ? <Ionicons name="checkmark" size={22} color={theme.colors.accent} /> : null}
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.section}>Widok półki</Text>
      <View style={styles.card} accessibilityRole="radiogroup">
        {SHELF_STYLES.map(({ value, icon, hint }, i) => {
          const selected = value === shelfStyle;
          return (
            <Pressable
              key={value}
              style={[styles.row, i > 0 && styles.divider]}
              onPress={() => setShelfStyle(value)}
              accessibilityRole="radio"
              accessibilityLabel={SHELF_STYLE_LABELS[value]}
              accessibilityHint={hint}
              accessibilityState={{ checked: selected }}
            >
              <Ionicons name={icon} size={22} color={theme.colors.accent} />
              <View style={styles.labelBox}>
                <Text style={styles.labelText}>{SHELF_STYLE_LABELS[value]}</Text>
                <Text style={styles.hint}>{hint}</Text>
              </View>
              {selected ? <Ionicons name="checkmark" size={22} color={theme.colors.accent} /> : null}
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.section}>Dźwięki</Text>
      <View style={styles.card} accessibilityRole="radiogroup">
        {SOUND_LEVELS.map((value, i) => {
          const selected = value === soundLevel;
          return (
            <Pressable
              key={value}
              style={[styles.row, i > 0 && styles.divider]}
              onPress={() => setSoundLevel(value)}
              accessibilityRole="radio"
              accessibilityLabel={`Dźwięki: ${SOUND_LEVEL_LABELS[value]}`}
              accessibilityHint={SOUND_LEVEL_HINTS[value]}
              accessibilityState={{ checked: selected }}
            >
              <Ionicons name={SOUND_ICONS[value]} size={22} color={theme.colors.accent} />
              <View style={styles.labelBox}>
                <Text style={styles.labelText}>{SOUND_LEVEL_LABELS[value]}</Text>
                <Text style={styles.hint}>{SOUND_LEVEL_HINTS[value]}</Text>
              </View>
              {selected ? <Ionicons name="checkmark" size={22} color={theme.colors.accent} /> : null}
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.section}>Internet</Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <Ionicons name={offline ? 'cloud-offline-outline' : 'cloud-outline'} size={22} color={theme.colors.accent} />
          <View style={styles.labelBox}>
            <Text style={styles.labelText}>Tryb offline</Text>
            <Text style={styles.hint}>
              {offline
                ? 'Shelfi nie łączy się z internetem: bez wyszukiwania i skanowania w MusicBrainz, pobierania okładek, odsłuchu i aktualizacji. Półka, dodawanie ręczne i kopia działają.'
                : 'Shelfi nie będzie korzystać z internetu, nawet gdy telefon jest połączony.'}
            </Text>
          </View>
          <Switch
            value={offline}
            onValueChange={setOffline}
            accessibilityLabel="Tryb offline"
            trackColor={{ true: theme.colors.primary }}
          />
        </View>
      </View>

      <Text style={styles.section}>Dane</Text>
      <View style={styles.card}>
        <Pressable
          style={styles.row}
          onPress={() => router.push('/backup')}
          accessibilityRole="button"
          accessibilityLabel="Kopia zapasowa"
        >
          <Ionicons name="archive-outline" size={22} color={theme.colors.accent} />
          <Text style={styles.label}>Kopia zapasowa</Text>
          <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
        </Pressable>
        <Pressable
          style={[styles.row, styles.divider]}
          onPress={() => router.push('/enrich')}
          accessibilityRole="button"
          accessibilityLabel="Uzupełnij dane płyt"
        >
          <Ionicons name="cloud-download-outline" size={22} color={theme.colors.accent} />
          <Text style={styles.label}>Uzupełnij dane płyt</Text>
          <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
        </Pressable>
        <Pressable
          style={[styles.row, styles.divider]}
          onPress={() => router.push('/stats')}
          accessibilityRole="button"
          accessibilityLabel="Statystyki"
        >
          <Ionicons name="stats-chart-outline" size={22} color={theme.colors.accent} />
          <Text style={styles.label}>Statystyki</Text>
          <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
        </Pressable>
        <Pressable
          style={[styles.row, styles.divider]}
          onPress={() => router.push('/storage')}
          accessibilityRole="button"
          accessibilityLabel="Pamięć"
        >
          <Ionicons name="folder-open-outline" size={22} color={theme.colors.accent} />
          <Text style={styles.label}>Pamięć</Text>
          <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
        </Pressable>
        {__DEV__ || devMode ? (
          <Pressable
            style={[styles.row, styles.divider]}
            onPress={() => router.push('/dev')}
            accessibilityRole="button"
            accessibilityLabel="Narzędzia deweloperskie"
          >
            <Ionicons name="construct-outline" size={22} color={theme.colors.accent} />
            <Text style={styles.label}>Narzędzia deweloperskie</Text>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {store ? (
        <>
          <Text style={styles.section}>Przypomnienie</Text>
          <ReminderSettingsCard
            store={store}
            requestPermission={requestNotificationPermission}
            onChange={() => void refreshBackupReminder(db, store)}
          />
        </>
      ) : null}

      <Text style={styles.section}>O aplikacji</Text>
      <View style={[styles.card, styles.about]}>
        <Text style={styles.aboutTitle} onPress={onVersionPress} suppressHighlighting>
          Shelfi, wersja {APP_VERSION}
        </Text>
        {devMode ? (
          <Text style={styles.small}>Tryb deweloperski jest włączony (Dane → Narzędzia deweloperskie).</Text>
        ) : null}
        <Button
          label="Co nowego w tej wersji"
          icon="sparkles-outline"
          variant="secondary"
          onPress={() => router.push('/whats-new')}
        />
        <UpdateCard />
        <Text style={styles.small}>{COPYRIGHT}</Text>
        <Text style={styles.small}>{DATA_SOURCES}</Text>
      </View>
    </ScrollView>
  );
}

/** Podgląd motywu: tło z kropką koloru głównego; „Automatyczny” to połówki jasnego i ciemnego. */
function Swatch({ choice, style }: { choice: ThemeChoice; style: object }) {
  if (choice === 'auto') {
    return (
      <View style={[style, { flexDirection: 'row' }]}>
        <View style={{ flex: 1, backgroundColor: THEMES.light.colors.background }} />
        <View style={{ flex: 1, backgroundColor: THEMES.dark.colors.background }} />
      </View>
    );
  }
  const c = THEMES[choice].colors;
  return (
    <View style={[style, { backgroundColor: c.background, alignItems: 'center', justifyContent: 'center' }]}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.primary }} />
    </View>
  );
}
