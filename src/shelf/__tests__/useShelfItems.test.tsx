import { act, renderHook } from '@testing-library/react-native';

import { dbChangeVersion, resetChangeTracking, startChangeTracking } from '@/db/changes';
import { createTestDb } from '@/db/testing/testDb';

import { addAlbum } from '../repository';
import { useShelfItems } from '../useShelfItems';

let focus: (() => void | (() => void)) | null = null;
let blur: (() => void) | void = undefined;
jest.mock('expo-router', () => ({
  useFocusEffect: (cb: () => void | (() => void)) => {
    focus = cb;
  },
}));

async function focusScreen() {
  await act(async () => {
    blur = focus!() ?? undefined;
  });
}
async function blurScreen() {
  await act(async () => {
    if (blur) blur();
  });
}

const album = (title: string) => ({
  source: 'MANUAL' as const,
  title,
  artists: [{ artist: { name: 'Kult' } }],
  tracks: [],
});

let emit: (tableName: string) => void;
beforeEach(() => {
  jest.useFakeTimers();
  startChangeTracking((cb) => {
    emit = (tableName) => cb({ tableName });
  });
});
afterEach(() => {
  resetChangeTracking();
  jest.useRealTimers();
});

test('powrót na półkę bez zmian w bazie nie czyta jej ponownie', async () => {
  const db = createTestDb();
  addAlbum(db, album('A'));
  const { result } = await renderHook(() => useShelfItems(db));
  await focusScreen();
  const first = result.current[0];
  expect(first).toHaveLength(1);
  await blurScreen();
  await focusScreen();
  expect(result.current[0]).toBe(first);
});

test('zmiana zgłoszona przed powrotem – półka czytana przy powrocie', async () => {
  const db = createTestDb();
  const { result } = await renderHook(() => useShelfItems(db));
  await focusScreen();
  await blurScreen();
  addAlbum(db, album('A'));
  emit('albums');
  await focusScreen();
  expect(result.current[0]).toHaveLength(1);
});

test('zmiana zgłoszona już po powrocie (zdarzenie spóźnione) – półka odświeża się sama', async () => {
  const db = createTestDb();
  const { result } = await renderHook(() => useShelfItems(db));
  await focusScreen();
  await blurScreen();
  addAlbum(db, album('A'));
  await focusScreen();
  expect(dbChangeVersion()).toBe(0);
  expect(result.current[0]).toHaveLength(0);
  emit('albums');
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
  expect(result.current[0]).toHaveLength(1);
});

test('bez śledzenia zmian półka jest czytana przy każdym powrocie', async () => {
  resetChangeTracking();
  const db = createTestDb();
  const { result } = await renderHook(() => useShelfItems(db));
  await focusScreen();
  await blurScreen();
  addAlbum(db, album('A'));
  await focusScreen();
  expect(result.current[0]).toHaveLength(1);
});
