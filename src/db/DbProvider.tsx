import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { openShelfDb, preMigrationSnapshotUri } from './client';
import { DbErrorView } from './DbErrorView';
import type { ShelfDb } from './types';
import { appLog, errorText } from '@/log/log';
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
      (error: unknown) => {
        appLog.error('baza', errorText(error));
        if (cancelled) return;
        setState({
          status: 'error',
          error: error instanceof Error ? error : new Error(String(error)),
        });
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status === 'error') {
    return <DbErrorView message={state.error.message} onShareSnapshot={shareSnapshotAction()} />;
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

/** Udostępnienie kopii sprzed migracji, gdy plik istnieje; inaczej `null`. */
function shareSnapshotAction(): (() => void) | null {
  const uri = preMigrationSnapshotUri();
  if (!uri) return null;
  try {
    if (!new File(uri).exists) return null;
  } catch {
    return null;
  }
  return () => {
    void Sharing.shareAsync(uri, { mimeType: 'application/x-sqlite3', dialogTitle: 'Zapisz kopię bazy Shelfi' });
  };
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
    message: { color: t.colors.textMuted, textAlign: 'center' },
  });
