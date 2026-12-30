import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo } from 'react';

import { useAutoBackup } from '@/autoBackup/useAutoBackup';
import { useBackupReminder } from '@/backupReminder/useBackupReminder';
import { useResumeSearches } from '@/batch/useResumeSearches';
import { DbProvider } from '@/db/DbProvider';
import { useExtrasQueue } from '@/enrich/useExtrasQueue';
import { AppErrorBoundary } from '@/errors/AppErrorBoundary';
import { FatalErrorOverlay } from '@/errors/FatalErrorOverlay';
import { startLog } from '@/log/startLog';
import { useOrphanCleanup } from '@/storage/useOrphanCleanup';
import { UndoDeleteBar } from '@/shelf/components/UndoDeleteBar';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { useStartupUpdateCheck } from '@/update/useStartupUpdateCheck';
import { useWhatsNewOnStart } from '@/whatsNew/useWhatsNewOnStart';

startLog();

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AppErrorBoundary fullScreen>
        <DbProvider>
          <ThemedStack />
        </DbProvider>
      </AppErrorBoundary>
      <FatalErrorOverlay />
    </ThemeProvider>
  );
}

function ThemedStack() {
  const theme = useTheme();
  const { colors } = theme;
  useBackupReminder();
  useAutoBackup();
  useStartupUpdateCheck();
  useOrphanCleanup();
  useWhatsNewOnStart();
  useResumeSearches();
  useExtrasQueue();

  // Tło pod ekranami (np. przy przejściach i klawiaturze) – bez białego błysku w ciemnym motywie.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [colors.background]);

  const navigationTheme = useMemo(() => {
    const baseTheme = theme.dark ? DarkTheme : DefaultTheme;
    return {
      ...baseTheme,
      colors: {
        ...baseTheme.colors,
        primary: colors.accent,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
        notification: colors.danger,
      },
    };
  }, [theme.dark, colors]);

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <Stack
        screenLayout={({ children }) => <AppErrorBoundary>{children}</AppErrorBoundary>}
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Shelfi' }} />
        <Stack.Screen name="album/[id]/index" options={{ title: 'Album' }} />
        <Stack.Screen name="album/[id]/edit" options={{ title: 'Edytuj album' }} />
        <Stack.Screen name="add/index" options={{ title: 'Dodaj płytę' }} />
        <Stack.Screen name="add/release/[mbid]" options={{ title: 'Płyta' }} />
        <Stack.Screen name="add/edition/[group]" options={{ title: 'Wybierz wydanie' }} />
        <Stack.Screen name="add/manual" options={{ title: 'Dodaj ręcznie' }} />
        <Stack.Screen name="add/scan" options={{ title: 'Skanuj kod' }} />
        <Stack.Screen name="add/batch" options={{ title: 'Lista skanów' }} />
        <Stack.Screen name="settings" options={{ title: 'Ustawienia' }} />
        <Stack.Screen name="backup" options={{ title: 'Kopia zapasowa' }} />
        <Stack.Screen name="enrich" options={{ title: 'Uzupełnij dane płyt' }} />
        <Stack.Screen name="random" options={{ title: 'Czego dziś posłuchać?' }} />
        <Stack.Screen name="stats" options={{ title: 'Statystyki' }} />
        <Stack.Screen name="storage" options={{ title: 'Pamięć' }} />
        <Stack.Screen name="dev" options={{ title: 'Narzędzia deweloperskie' }} />
        <Stack.Screen name="logs" options={{ title: 'Logi' }} />
        <Stack.Screen name="artist/[name]" options={{ title: 'Artysta' }} />
        <Stack.Screen name="whats-new" options={{ title: 'Co nowego', presentation: 'modal' }} />
      </Stack>
      <UndoDeleteBar />
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
    </NavigationThemeProvider>
  );
}
