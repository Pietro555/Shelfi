import * as Clipboard from 'expo-clipboard';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { FlatList, Share, StyleSheet, View } from 'react-native';

import { appLog, formatLog, formatLogTime, type LogEntry } from '@/log/log';
import { logHeader } from '@/log/startLog';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { ActionMessage } from '@/ui/ActionMessage';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

/** Dziennik aplikacji (ekran Logi i ekrany błędów) od najnowszego wpisu: kopiowanie, udostępnianie i czyszczenie. */
export function LogsView() {
  const styles = useThemedStyles(makeStyles);
  const bottomPadding = useBottomPadding(16);
  const entries = useSyncExternalStore(appLog.subscribe, appLog.entries, appLog.entries);
  const newestFirst = useMemo(() => [...entries].reverse(), [entries]);
  const [message, setMessage] = useState<string | null>(null);
  const empty = entries.length === 0;

  const run = async (action: (text: string) => Promise<unknown>, done: string | null) => {
    try {
      await action(formatLog(entries, logHeader()));
      setMessage(done);
    } catch (e) {
      setMessage(`Nie udało się: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const header = (
    <View style={styles.header}>
      <Text style={styles.hint}>
        Ostatnie zdarzenia aplikacji, najnowsze na górze. Zostają w telefonie, dopóki ich nie skopiujesz albo nie
        udostępnisz. Adresy są zapisane bez parametrów.
      </Text>
      <View style={styles.buttons}>
        <Button
          label="Kopiuj"
          icon="copy-outline"
          style={styles.button}
          disabled={empty}
          onPress={() => void run((text) => Clipboard.setStringAsync(text), 'Skopiowano logi.')}
        />
        <Button
          label="Udostępnij"
          icon="share-social-outline"
          variant="secondary"
          style={styles.button}
          disabled={empty}
          onPress={() => void run((message) => Share.share({ message, title: 'Logi Shelfi' }), null)}
        />
      </View>
      <Button
        label="Wyczyść"
        icon="trash-outline"
        variant="danger"
        disabled={empty}
        onPress={() => {
          appLog.clear();
          setMessage('Wyczyszczono logi.');
        }}
      />
      <ActionMessage text={message} />
      {empty ? <Text style={styles.hint}>Brak wpisów.</Text> : null}
    </View>
  );

  return (
    <FlatList
      data={newestFirst}
      keyExtractor={(e) => String(e.id)}
      ListHeaderComponent={header}
      contentContainerStyle={[styles.content, bottomPadding]}
      renderItem={({ item }) => <Row entry={item} />}
    />
  );
}

function Row({ entry }: { entry: LogEntry }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row}>
      <Text style={styles.meta}>
        {formatLogTime(entry.at)} · {entry.tag}
      </Text>
      <Text
        selectable
        style={[styles.text, entry.level === 'error' && styles.error, entry.level === 'warn' && styles.warn]}
      >
        {entry.text}
      </Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: 16 },
    header: { gap: 12, marginBottom: 8 },
    hint: { color: t.colors.textMuted, lineHeight: 20 },
    buttons: { flexDirection: 'row', gap: 12 },
    button: { flex: 1 },
    row: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: t.colors.border },
    meta: { color: t.colors.textMuted, fontSize: 12 },
    text: { fontSize: 14, lineHeight: 19 },
    warn: { fontWeight: '600' },
    error: { color: t.colors.danger, fontWeight: '600' },
  });
