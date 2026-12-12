import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { DbProvider } from '@/db/DbProvider';

export default function RootLayout() {
  return (
    <DbProvider>
      <Stack>
        <Stack.Screen name="index" options={{ title: 'Shelfi' }} />
        <Stack.Screen name="album/[id]" options={{ title: 'Album' }} />
      </Stack>
      <StatusBar style="auto" />
    </DbProvider>
  );
}
