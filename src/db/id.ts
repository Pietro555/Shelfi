import { randomUUID } from 'expo-crypto';

/** Nowy identyfikator rekordu (UUID v4). */
export function newId(): string {
  return randomUUID();
}
