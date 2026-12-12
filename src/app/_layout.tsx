import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { DbProvider } from '@/db/DbProvider';

export default function RootLayout() {
  return (
    <DbProvider>
      <Stack>
        <Stack.Screen name="index" options={{ title: 'Shelfi' }} />
        <Stack.Screen name="album/[id]/index" options={{ title: 'Album' }} />
        <Stack.Screen name="album/[id]/edit" options={{ title: 'Edytuj album' }} />
        <Stack.Screen name="add/index" options={{ title: 'Dodaj płytę' }} />
        <Stack.Screen name="add/release/[mbid]" options={{ title: 'Płyta' }} />
        <Stack.Screen name="add/manual" options={{ title: 'Dodaj ręcznie' }} />
        <Stack.Screen name="add/scan" options={{ title: 'Skanuj kod' }} />
        <Stack.Screen name="backup" options={{ title: 'Kopia zapasowa' }} />
      </Stack>
      <StatusBar style="auto" />
    </DbProvider>
  );
}
