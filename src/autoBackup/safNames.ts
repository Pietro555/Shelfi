function decode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/** Ostatni fragment adresu po zdekodowaniu, np. `primary:Download/Shelfi`. */
function lastSegment(uri: string): string {
  return decode(uri.replace(/\/+$/, '').split('/').pop() ?? '');
}

/**
 * Nazwa pliku z adresu (także SAF, gdzie ostatni fragment to zakodowane `primary:Folder/plik.json`).
 */
export function safName(uri: string): string {
  return lastSegment(uri).split('/').pop() ?? '';
}

/** Czytelna nazwa folderu wybranego przez SAF: ścieżka bez identyfikatora pamięci. */
export function folderLabel(uri: string): string {
  const id = lastSegment(uri);
  const path = id.includes(':') ? id.slice(id.indexOf(':') + 1) : id;
  return path || 'Pamięć wewnętrzna';
}
