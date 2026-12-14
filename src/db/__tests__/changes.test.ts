import { dbChangeVersion, onDbChange, resetChangeTracking, startChangeTracking } from '../changes';

afterEach(() => resetChangeTracking());

function fakeSource() {
  let emit: (e: { tableName: string }) => void = () => {};
  return {
    subscribe: (cb: (e: { tableName: string }) => void) => {
      emit = cb;
    },
    emit: (tableName: string) => emit({ tableName }),
  };
}

test('bez śledzenia wersja to null (np. testy na better-sqlite3)', () => {
  expect(dbChangeVersion()).toBeNull();
});

test('zmiana w tabelach półki podbija wersję i powiadamia słuchaczy', () => {
  const source = fakeSource();
  startChangeTracking(source.subscribe);
  const seen = jest.fn();
  const off = onDbChange(seen);
  expect(dbChangeVersion()).toBe(0);
  source.emit('albums');
  source.emit('tracks');
  expect(dbChangeVersion()).toBe(2);
  expect(seen).toHaveBeenCalledTimes(2);
  off();
  source.emit('artists');
  expect(seen).toHaveBeenCalledTimes(2);
});

test('zmiany w innych tabelach (kv-store, migracje) są pomijane', () => {
  const source = fakeSource();
  startChangeTracking(source.subscribe);
  source.emit('storage');
  source.emit('__drizzle_migrations');
  expect(dbChangeVersion()).toBe(0);
});
