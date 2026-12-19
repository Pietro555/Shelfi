import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { APP_VERSION } from '@/appVersion';
import type { Theme } from '@/theme/themes';
import { useTheme } from '@/theme/ThemeProvider';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';
import { dropSection, parseMarkdown, type Block } from '@/whatsNew/markdown';
import { fetchReleaseNotes, type ReleaseNote } from '@/whatsNew/releaseNotes';
import { takePendingNotes } from '@/whatsNew/startup';

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; notes: ReleaseNote[] };

/** Opis bieżącej wersji (otwarcie z Ustawień albo Narzędzi deweloperskich). */
async function loadCurrent(): Promise<State> {
  const notes = await fetchReleaseNotes({ after: null, upTo: APP_VERSION });
  return notes ? { status: 'ready', notes } : { status: 'error' };
}

/** „Co nowego”: opisy wydań z GitHub Releases – po aktualizacji albo z Ustawień → O aplikacji. */
export default function WhatsNewScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const bottomPadding = useBottomPadding(16);
  const [state, setState] = useState<State>(() => {
    const pending = takePendingNotes();
    return pending ? { status: 'ready', notes: pending } : { status: 'loading' };
  });

  useEffect(() => {
    if (state.status !== 'loading') return;
    let active = true;
    loadCurrent()
      .catch((): State => ({ status: 'error' }))
      .then((s) => {
        if (active) setState(s);
      });
    return () => {
      active = false;
    };
    // tylko przy otwarciu ekranu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ScrollView contentContainerStyle={[styles.content, bottomPadding]}>
      {state.status === 'loading' ? <ActivityIndicator color={colors.accent} accessibilityLabel="Wczytuję" /> : null}
      {state.status === 'error' ? (
        <Text style={styles.muted}>Nie udało się pobrać opisu. Sprawdź internet.</Text>
      ) : null}
      {state.status === 'ready' && state.notes.length === 0 ? (
        <Text style={styles.muted}>Brak opisu wersji {APP_VERSION} na GitHubie.</Text>
      ) : null}
      {state.status === 'ready'
        ? state.notes.map((note) => (
            <View key={note.version} style={styles.card}>
              <Text style={styles.version} accessibilityRole="header">
                Wersja {note.version}
              </Text>
              {dropSection(parseMarkdown(note.body), 'Instalacja').map((block, i) => (
                <BlockView key={i} block={block} styles={styles} />
              ))}
            </View>
          ))
        : null}
      <Button label="Super, dzięki" onPress={() => router.back()} />
    </ScrollView>
  );
}

function BlockView({ block, styles }: { block: Block; styles: ReturnType<typeof makeStyles> }) {
  const spans = block.spans.map((s, i) => (
    <Text key={i} style={s.bold ? styles.bold : undefined}>
      {s.text}
    </Text>
  ));
  if (block.type === 'heading') return <Text style={styles.heading}>{spans}</Text>;
  if (block.type === 'bullet') {
    return (
      <View style={styles.bulletRow}>
        <Text style={styles.text}>•</Text>
        <Text style={[styles.text, styles.bulletText]}>{spans}</Text>
      </View>
    );
  }
  return <Text style={styles.text}>{spans}</Text>;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: t.space(4), gap: t.space(4) },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.l,
      borderWidth: 1,
      borderColor: t.colors.border,
      padding: t.space(4),
      gap: t.space(2),
    },
    version: { fontSize: 20, fontWeight: '700', color: t.colors.text },
    heading: { fontSize: 16, fontWeight: '700', color: t.colors.text, marginTop: t.space(2) },
    text: { fontSize: 15, lineHeight: 21, color: t.colors.text },
    bold: { fontWeight: '700' },
    muted: { fontSize: 15, color: t.colors.textMuted },
    bulletRow: { flexDirection: 'row', gap: t.space(2) },
    bulletText: { flex: 1 },
  });
