import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import type { KeyValueStore } from '@/theme/themeStorage';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text } from '@/ui/Text';

import type { ReminderInterval, ReminderSettings } from './plan';
import { loadReminderSettings, saveReminderSettings, setReminderEnabled } from './reminderStorage';

const INTERVALS: { id: ReminderInterval; label: string }[] = [
  { id: 'week', label: 'Co tydzień' },
  { id: 'month', label: 'Co miesiąc' },
];

interface Props {
  store: KeyValueStore;
  requestPermission: () => Promise<boolean>;
  /** Po każdej zmianie ustawień – przeliczenie zaplanowanego przypomnienia. */
  onChange: () => void;
}

/** Ustawienia przypomnienia o kopii zapasowej: włącznik i okres. */
export function ReminderSettingsCard({ store, requestPermission, onChange }: Props) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [settings, setSettings] = useState<ReminderSettings>(() => loadReminderSettings(store));
  const [denied, setDenied] = useState(false);

  const toggle = async (enabled: boolean) => {
    const result = await setReminderEnabled(store, enabled, requestPermission);
    setDenied(enabled && !result);
    setSettings(loadReminderSettings(store));
    onChange();
  };

  const choose = (interval: ReminderInterval) => {
    const next = { ...settings, interval };
    saveReminderSettings(store, next);
    setSettings(next);
    onChange();
  };

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Ionicons name="notifications-outline" size={22} color={theme.colors.accent} />
        <Text style={styles.label}>Przypominaj o kopii zapasowej</Text>
        <Switch
          value={settings.enabled}
          onValueChange={(v) => void toggle(v)}
          accessibilityLabel="Przypominaj o kopii zapasowej"
          trackColor={{ true: theme.colors.primary }}
        />
      </View>
      {settings.enabled ? (
        <View accessibilityRole="radiogroup">
          {INTERVALS.map((i) => {
            const selected = settings.interval === i.id;
            return (
              <Pressable
                key={i.id}
                style={[styles.row, styles.divider]}
                onPress={() => choose(i.id)}
                accessibilityRole="radio"
                accessibilityLabel={i.label}
                accessibilityState={{ checked: selected }}
              >
                <Text style={[styles.label, styles.indent]}>{i.label}</Text>
                {selected ? <Ionicons name="checkmark" size={22} color={theme.colors.accent} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
      <Text style={[styles.small, styles.divider]}>
        {denied
          ? 'Brak zgody na powiadomienia. Włącz je dla Shelfi w ustawieniach telefonu.'
          : 'Powiadomienie przyjdzie tylko wtedy, gdy od ostatniej kopii zmieniła się kolekcja.'}
      </Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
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
    indent: { marginLeft: 22 + t.space(3) },
    small: { color: t.colors.textMuted, fontSize: 13, lineHeight: 18, padding: t.space(4) },
  });
