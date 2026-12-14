import { sql } from 'drizzle-orm';

import { createEmptyTestDb, createTestDb, applyTestMigrations } from '@/db/testing/testDb';

import journal from '../../../drizzle/meta/_journal.json';
import { lastAppliedMigrationAt, needsSnapshot, snapshotBeforeMigrations } from '../preMigrationSnapshot';

const firstOf = (db: ReturnType<typeof createEmptyTestDb>) => (query: string) =>
  db.get<Record<string, unknown>>(sql.raw(query)) ?? null;

describe('needsSnapshot', () => {
  const j = { entries: [{ when: 10 }, { when: 20 }, { when: 30 }] };

  test('nowa baza (bez tabeli migracji) – nie ma czego chronić', () => {
    expect(needsSnapshot(null, j)).toBe(false);
  });

  test('są migracje nowsze niż ostatnia zastosowana – kopia potrzebna', () => {
    expect(needsSnapshot(20, j)).toBe(true);
  });

  test('wszystkie zastosowane – bez kopii', () => {
    expect(needsSnapshot(30, j)).toBe(false);
  });
});

describe('lastAppliedMigrationAt', () => {
  test('pusta baza – null', () => {
    expect(lastAppliedMigrationAt(firstOf(createEmptyTestDb()))).toBeNull();
  });

  test('po migracjach – czas ostatniej z dziennika', () => {
    const db = createTestDb();
    expect(lastAppliedMigrationAt(firstOf(db))).toBe(journal.entries.at(-1)!.when);
  });
});

describe('snapshotBeforeMigrations', () => {
  test('robi kopię tylko gdy są oczekujące migracje', async () => {
    const snapshot = jest.fn().mockResolvedValue(undefined);
    expect(await snapshotBeforeMigrations({ lastAppliedAt: 1, journal: { entries: [{ when: 2 }] }, snapshot })).toBe(
      true,
    );
    expect(snapshot).toHaveBeenCalledTimes(1);
    expect(await snapshotBeforeMigrations({ lastAppliedAt: 2, journal: { entries: [{ when: 2 }] }, snapshot })).toBe(
      false,
    );
    expect(snapshot).toHaveBeenCalledTimes(1);
  });

  test('błąd kopii nie blokuje startu aplikacji', async () => {
    const snapshot = jest.fn().mockRejectedValue(new Error('dysk pełny'));
    await expect(
      snapshotBeforeMigrations({ lastAppliedAt: 1, journal: { entries: [{ when: 2 }] }, snapshot }),
    ).resolves.toBe(false);
  });
});

test('applyTestMigrations jest idempotentne (dziennik drizzle po czasie)', () => {
  const db = createTestDb();
  expect(() => applyTestMigrations(db)).not.toThrow();
});
