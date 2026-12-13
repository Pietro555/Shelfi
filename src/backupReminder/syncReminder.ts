export interface ReminderScheduler {
  cancel: () => Promise<void>;
  schedule: (date: Date) => Promise<void>;
}

/** Zastępuje zaplanowane przypomnienie nowym terminem (albo tylko anuluje). Błąd nie przerywa aplikacji. */
export async function syncReminder(scheduler: ReminderScheduler, date: Date | null): Promise<void> {
  try {
    await scheduler.cancel();
    if (date) await scheduler.schedule(date);
  } catch {
    // przypomnienie to dodatek – bez niego aplikacja działa
  }
}
