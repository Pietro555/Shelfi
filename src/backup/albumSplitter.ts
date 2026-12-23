const QUOTE = 0x22;
const BACKSLASH = 0x5c;
const OPEN_BRACE = 0x7b;
const CLOSE_BRACE = 0x7d;
const OPEN_BRACKET = 0x5b;
const CLOSE_BRACKET = 0x5d;

/** Nagłówek kopii ma ok. 100 znaków; dłuższy początek bez listy płyt to inny plik (np. film wybrany przez pomyłkę). */
const MAX_HEAD_BYTES = 64 * 1024;

export interface AlbumSplitter {
  /** Dokłada kawałek pliku; zwraca teksty JSON płyt, które się w nim skończyły. */
  push(chunk: Uint8Array): string[];
  /** Wszystko przed listą płyt, domknięte do poprawnego JSON-a z pustą listą; `null`, póki listy nie widać. */
  head(): string | null;
  /** Lista płyt i cały plik są domknięte. */
  complete(): boolean;
  /** Początek pliku na pewno nie jest nagłówkiem kopii. */
  rejected(): boolean;
}

/**
 * Dzieli plik kopii (`{…,"albums":[{…},{…}]}`) na pojedyncze płyty, bez wczytywania całości. Działa na bajtach:
 * znaki sterujące JSON-a to ASCII, więc polskie litery przecięte na granicy kawałka nie przeszkadzają,
 * a wnętrze tekstów (obrazy w base64) przeskakuje `indexOf`, bez oglądania każdego znaku.
 */
export function createAlbumSplitter(): AlbumSplitter {
  const decoder = new TextDecoder();
  let state: 'head' | 'list' | 'album' | 'tail' | 'done' | 'rejected' = 'head';
  let headBytes = new Uint8Array(0);
  let headText: string | null = null;
  // Płyta w trakcie: gotowe kawałki, głębokość nawiasów i stan tekstu w cudzysłowie.
  let parts: Uint8Array[] = [];
  let depth = 0;
  let inString = false;
  /** Liczba ukośników tuż przed bieżącym miejscem (nieparzysta = następny cudzysłów nie kończy tekstu). */
  let slashes = 0;

  function scanAlbum(bytes: Uint8Array, start: number): number {
    let i = start;
    while (i < bytes.length) {
      if (inString) {
        const quote = bytes.indexOf(QUOTE, i);
        const end = quote < 0 ? bytes.length : quote;
        let run = 0;
        while (end - run > i && bytes[end - run - 1] === BACKSLASH) run++;
        if (end - run === i) run += slashes; // same ukośniki od początku kawałka – dolicz poprzednie
        if (quote < 0) {
          slashes = run;
          return -1;
        }
        slashes = 0;
        if (run % 2 === 0) inString = false;
        i = quote + 1;
        continue;
      }
      const c = bytes[i++];
      if (c === QUOTE) {
        inString = true;
        slashes = 0;
      } else if (c === OPEN_BRACE || c === OPEN_BRACKET) depth++;
      else if (c === CLOSE_BRACE || c === CLOSE_BRACKET) {
        depth--;
        if (depth === 0) return i;
      }
    }
    return -1;
  }

  return {
    push(chunk) {
      const albums: string[] = [];
      let bytes = chunk;
      let i = 0;
      if (state === 'head') {
        headBytes = concat([headBytes, chunk]);
        const list = findAlbumList(headBytes);
        if (list < 0) {
          if (headBytes.length > MAX_HEAD_BYTES) state = 'rejected';
          return albums;
        }
        headText = `${decoder.decode(headBytes.subarray(0, list))}]}`;
        bytes = headBytes;
        i = list;
        headBytes = new Uint8Array(0);
        state = 'list';
      }
      while (i < bytes.length) {
        if (state === 'album') {
          const end = scanAlbum(bytes, i);
          if (end < 0) {
            parts.push(bytes.slice(i));
            return albums;
          }
          parts.push(bytes.subarray(i, end));
          albums.push(decoder.decode(parts.length === 1 ? parts[0] : concat(parts)));
          parts = [];
          state = 'list';
          i = end;
          continue;
        }
        const c = bytes[i];
        if (state === 'list' && c === OPEN_BRACE) {
          state = 'album';
          depth = 0;
          continue;
        }
        if (state === 'list' && c === CLOSE_BRACKET) state = 'tail';
        else if (state === 'tail' && c === CLOSE_BRACE) state = 'done';
        i++;
      }
      return albums;
    },
    head: () => headText,
    complete: () => state === 'done',
    rejected: () => state === 'rejected',
  };
}

function concat(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** Miejsce tuż za `[` listy płyt (klucz `albums` na najwyższym poziomie) albo -1. */
function findAlbumList(bytes: Uint8Array): number {
  let text = '';
  for (let i = 0; i < Math.min(bytes.length, MAX_HEAD_BYTES); i++) text += String.fromCharCode(bytes[i]);
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      let end = i + 1;
      while (end < text.length && text[end] !== '"') end += text[end] === '\\' ? 2 : 1;
      const list = depth === 1 && text.slice(i, end + 1) === '"albums"' ? /^\s*:\s*\[/.exec(text.slice(end + 1)) : null;
      if (list) return end + 1 + list[0].length;
      i = end;
    } else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') depth--;
  }
  return -1;
}
