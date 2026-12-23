import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import type { BackupKind } from '@/backup/exportBackup';
import { useTheme } from '@/theme/ThemeProvider';
import type { KeyValueStore } from '@/theme/themeStorage';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { ActionMessage } from '@/ui/ActionMessage';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

import type { AutoBackupResult } from './runAutoBackup';
import { folderLabel } from './safNames';
import {
  KEEP_CHOICES,
  loadAutoBackupSettings,
  loadAutoBackupStatus,
  saveAutoBackupSettings,
  type AutoBackupInterval,
  type AutoBackupSettings,
} from './settings';

const INTERVALS: { value: AutoBackupInterval; label: string }[] = [
  { value: 'day', label: 'Codziennie' },
  { value: 'week', label: 'Co tydzień' },
];

const KINDS: { value: BackupKind; label: string }[] = [
  { value: 'full', label: 'Pełna' },
  { value: 'short', label: 'Skrócona' },
];

const KIND_HINT: Record<BackupKind, string> = {
  full: 'Wszystkie dane i obrazy. Największy plik, po wczytaniu nic nie trzeba pobierać.',
  short:
    'Wszystkie dane, ale bez obrazów, które da się pobrać z internetu. Twoje zdjęcia okładek i obrazy płyt dodanych ręcznie są w kopii.',
};

interface Props {
  store: KeyValueStore;
  /** Systemowy wybór folderu; adres albo `null` po anulowaniu. */
  pickFolder: () => Promise<string | null>;
  /** Kopia od razu, bez sprawdzania terminu. */
  runNow: () => Promise<AutoBackupResult>;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** „14.12.2026, 18:30” – czas lokalny. */
export function formatBackupTime(ts: number): string {
  const d = new Date(ts);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function resultText(result: AutoBackupResult): string | null {
  switch (result.kind) {
    case 'done':
      return `Kopia zapisana. Płyty w kopii: ${result.count}.`;
    case 'busy':
      return 'Kopia właśnie się zapisuje.';
    case 'error':
      return result.message;
    default:
      return null;
  }
}

/** Automatyczna kopia: włącznik, folder, jak często, ile kopii trzymać, stan ostatniej kopii. */
export function AutoBackupCard({ store, pickFolder, runNow }: Props) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [settings, setSettings] = useState<AutoBackupSettings>(() => loadAutoBackupSettings(store));
  const [status, setStatus] = useState(() => loadAutoBackupStatus(store));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const update = (patch: Partial<AutoBackupSettings>) => {
    const next = { ...loadAutoBackupSettings(store), ...patch };
    saveAutoBackupSettings(store, next);
    setSettings(next);
    return next;
  };

  const backupNow = async () => {
    setBusy(true);
    setMessage(null);
    try {
      setMessage(resultText(await runNow()));
    } catch (e) {
      setMessage(`Nie udało się zapisać kopii: ${e instanceof Error ? e.message : e}`);
    } finally {
      setStatus(loadAutoBackupStatus(store));
      setBusy(false);
    }
  };

  const choose = async (): Promise<string | null> => {
    try {
      return await pickFolder();
    } catch (e) {
      setMessage(`Nie udało się wybrać folderu: ${e instanceof Error ? e.message : e}`);
      return null;
    }
  };

  const toggle = async (enabled: boolean) => {
    if (!enabled) {
      update({ enabled: false });
      return;
    }
    const folderUri = settings.folderUri ?? (await choose());
    if (!folderUri) return;
    update({ enabled: true, folderUri });
    await backupNow();
  };

  const changeFolder = async () => {
    const folderUri = await choose();
    if (!folderUri) return;
    update({ folderUri });
    if (status.error) await backupNow();
  };

  // Po przejściu na pełną od razu jest pełna kopia – bez czekania na kolejną zmianę na półce.
  const changeKind = async (kind: BackupKind) => {
    if (kind === settings.kind) return;
    update({ kind });
    if (kind === 'full') await backupNow();
  };

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Ionicons name="sync-outline" size={22} color={theme.colors.accent} />
        <Text style={styles.label}>Automatyczna kopia</Text>
        <Switch
          value={settings.enabled}
          onValueChange={(v) => void toggle(v)}
          disabled={busy}
          accessibilityLabel="Automatyczna kopia"
          trackColor={{ true: theme.colors.primary }}
        />
      </View>

      {settings.enabled && settings.folderUri ? (
        <View style={[styles.body, styles.divider]}>
          <View style={styles.folderRow}>
            <Ionicons name="folder-outline" size={20} color={theme.colors.textMuted} />
            <Text style={styles.folder} numberOfLines={2}>
              {folderLabel(settings.folderUri)}
            </Text>
            <Pressable
              onPress={() => void changeFolder()}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Zmień folder"
              hitSlop={8}
            >
              <Text style={styles.link}>Zmień</Text>
            </Pressable>
          </View>

          <Text style={styles.caption}>Rodzaj kopii</Text>
          <Choice
            options={KINDS}
            selected={settings.kind}
            onSelect={(kind) => void changeKind(kind)}
            labelPrefix="Rodzaj kopii: "
            disabled={busy}
          />
          <Text style={styles.hint}>{KIND_HINT[settings.kind]}</Text>

          <Text style={styles.caption}>Jak często</Text>
          <Choice
            options={INTERVALS}
            selected={settings.interval}
            onSelect={(interval) => update({ interval })}
          />

          <Text style={styles.caption}>Ile kopii trzymać</Text>
          <Choice
            options={KEEP_CHOICES.map((k) => ({ value: k, label: String(k) }))}
            selected={settings.keep}
            onSelect={(keep) => update({ keep })}
            labelPrefix="Trzymaj kopii: "
          />

          <Text style={[styles.status, status.error ? styles.error : null]}>
            {status.error
              ? status.error
              : status.lastAt !== null
                ? `Ostatnia kopia: ${formatBackupTime(status.lastAt)}, płyty: ${status.lastCount ?? 0}.`
                : 'Jeszcze nie było automatycznej kopii.'}
          </Text>

          <Button
            label="Zrób kopię teraz"
            accessibilityLabel="Zrób kopię teraz"
            icon="save-outline"
            variant="secondary"
            busy={busy}
            disabled={busy}
            onPress={() => void backupNow()}
          />
          <ActionMessage text={message} />
        </View>
      ) : (
        <ActionMessage text={message} />
      )}

      <Text style={[styles.small, styles.divider]}>
        Kopia zapisuje się sama przy wyjściu z aplikacji, gdy od ostatniej kopii zmieniła się kolekcja. Starsze
        automatyczne kopie ponad wybraną liczbę są usuwane (pełne i skrócone liczone osobno); inne pliki w folderze zostają.
      </Text>
    </View>
  );
}

function Choice<T extends string | number>({
  options,
  selected,
  onSelect,
  labelPrefix = '',
  disabled = false,
}: {
  options: { value: T; label: string }[];
  selected: T;
  onSelect: (v: T) => void;
  labelPrefix?: string;
  disabled?: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.chips} accessibilityRole="radiogroup">
      {options.map((o) => {
        const active = o.value === selected;
        return (
          <Pressable
            key={String(o.value)}
            style={[styles.chip, active && styles.chipActive]}
            onPress={() => onSelect(o.value)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityLabel={`${labelPrefix}${o.label}`}
            accessibilityState={{ checked: active, disabled }}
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
    body: { padding: t.space(4), gap: t.space(2.5) },
    divider: { borderTopWidth: 1, borderTopColor: t.colors.border },
    label: { flex: 1, color: t.colors.text, fontSize: 16, fontWeight: '600' },
    folderRow: { flexDirection: 'row', alignItems: 'center', gap: t.space(2) },
    folder: { flex: 1, color: t.colors.text },
    link: { color: t.colors.accent, fontWeight: '600' },
    caption: { color: t.colors.textMuted, fontSize: 13, marginTop: t.space(1) },
    hint: { color: t.colors.textMuted, fontSize: 13, lineHeight: 18 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space(2) },
    chip: {
      paddingHorizontal: t.space(3.5),
      paddingVertical: t.space(1.5),
      borderRadius: 999,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surfaceAlt,
    },
    chipActive: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
    chipText: { color: t.colors.text },
    chipTextActive: { color: t.colors.onPrimary, fontWeight: '600' },
    status: { color: t.colors.textMuted, lineHeight: 20, marginTop: t.space(1) },
    error: { color: t.colors.danger },
    small: { color: t.colors.textMuted, fontSize: 13, lineHeight: 18, padding: t.space(4) },
  });
