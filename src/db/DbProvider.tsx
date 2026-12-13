import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { openShelfDb } from './client';
import type { ShelfDb } from './types';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text } from '@/ui/Text';

const DbContext = createContext<ShelfDb | null>(null);

type State = { status: 'loading' } | { status: 'ready'; db: ShelfDb } | { status: 'error'; error: Error };

/** Otwiera lokalną bazę, uruchamia migracje i udostępnia `db` ekranom. */
export function DbProvider({ children }: { children: ReactNode }) {
  const styles = useThemedStyles(makeStyles);
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    openShelfDb().then(
      (db) => !cancelled && setState({ status: 'ready', db }),
      (error: unknown) =>
        !cancelled &&
        setState({
          status: 'error',
          error: error instanceof Error ? error : new Error(String(error)),
        }),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status === 'error') {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Nie udało się otworzyć półki</Text>
        <Text style={styles.message}>{state.error.message}</Text>
      </View>
    );
  }
  if (state.status === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
        <Text style={styles.message}>Przygotowuję półkę…</Text>
      </View>
    );
  }
  return <DbContext.Provider value={state.db}>{children}</DbContext.Provider>;
}

export function useDb(): ShelfDb {
  const value = useContext(DbContext);
  if (!value) {
    throw new Error('useDb() musi być użyte wewnątrz <DbProvider>');
  }
  return value;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      padding: 24,
      backgroundColor: t.colors.background,
    },
    title: { fontSize: 18, fontWeight: '600' },
    message: { color: t.colors.textMuted, textAlign: 'center' },
  });
