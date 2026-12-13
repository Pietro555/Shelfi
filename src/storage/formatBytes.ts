const KB = 1024;
const MB = KB * 1024;
const GB = MB * 1024;

/** Rozmiar po polsku: „512 B”, „340 KB”, „1,2 MB”, „2,5 GB”. */
export function formatBytes(n: number): string {
  if (n < KB) return `${n} B`;
  if (n < MB) return `${Math.round(n / KB)} KB`;
  if (n < GB) return `${(n / MB).toFixed(1).replace('.', ',')} MB`;
  return `${(n / GB).toFixed(1).replace('.', ',')} GB`;
}
