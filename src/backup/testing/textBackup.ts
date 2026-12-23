import type { OpenBackup } from '../readBackup';

/** Kopia z tekstu w pamięci, podawana kawałkami po `chunk` bajtów jak plik z telefonu. */
export function textBackup(text: string, chunk = 64): OpenBackup {
  const bytes = new Uint8Array(Buffer.from(text));
  return () => {
    let at = 0;
    return {
      size: bytes.length,
      read: async () => bytes.slice(at, (at += chunk)),
      close: () => {},
    };
  };
}
