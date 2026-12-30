import { type ReactNode, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogsView } from '@/log/LogsView';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

interface Props {
  title: string;
  /** Co się stało i co można zrobić. */
  text?: string;
  /** Techniczna treść błędu. */
  detail: string;
  /** Główne przyciski; „Pokaż logi” jest zawsze pod nimi. */
  children?: ReactNode;
  /** Widok sięga pod pasek stanu (bez nagłówka nawigacji nad nim). */
  fullScreen?: boolean;
}

/** Ekran błędu. Logi otwiera u siebie, bez nawigacji, bo ta też mogła przestać działać. */
export function ErrorView({ title, text, detail, children, fullScreen = false }: Props) {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const [logsOpen, setLogsOpen] = useState(false);
  const top = fullScreen ? insets.top : 0;

  if (logsOpen) {
    return (
      <View style={[styles.screen, { paddingTop: top }]}>
        <View style={styles.logsBar}>
          <Button label="Zamknij logi" icon="arrow-back" variant="secondary" onPress={() => setLogsOpen(false)} />
        </View>
        <LogsView />
      </View>
    );
  }
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: 24 + top, paddingBottom: 24 + insets.bottom }]}
    >
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {text ? <Text style={styles.text}>{text}</Text> : null}
      <Text style={styles.detail} selectable>
        {detail}
      </Text>
      {children}
      <Button
        label="Pokaż logi"
        icon="document-text-outline"
        variant="secondary"
        onPress={() => setLogsOpen(true)}
      />
    </ScrollView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.background },
    content: { flexGrow: 1, justifyContent: 'center', gap: 12, paddingHorizontal: 24 },
    logsBar: { paddingHorizontal: 16, paddingTop: 12 },
    title: { fontSize: 20, fontWeight: '700', textAlign: 'center' },
    text: { color: t.colors.textMuted, textAlign: 'center', lineHeight: 20 },
    detail: {
      padding: 12,
      borderRadius: t.radius.m,
      backgroundColor: t.colors.surfaceAlt,
      fontSize: 13,
      lineHeight: 18,
      overflow: 'hidden',
    },
  });
