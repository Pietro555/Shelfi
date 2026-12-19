/** Fragment tekstu: zwykły albo pogrubiony. */
export interface Span {
  text: string;
  bold: boolean;
}

export type Block = { type: 'heading' | 'bullet' | 'paragraph'; spans: Span[] };

/**
 * Tekst w linii: `**pogrubienie**`; `kod` i linki `[tekst](url)` zostają jako sam tekst.
 * Inne znaczniki (i niedomknięte `**`) zostają bez zmian.
 */
export function parseInline(line: string): Span[] {
  const plain = line.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/`([^`]*)`/g, '$1');
  const spans: Span[] = [];
  const push = (text: string, bold: boolean) => {
    if (!text) return;
    const last = spans[spans.length - 1];
    if (last && last.bold === bold) last.text += text;
    else spans.push({ text, bold });
  };
  const re = /\*\*(.+?)\*\*/g;
  let pos = 0;
  for (let m = re.exec(plain); m; m = re.exec(plain)) {
    push(plain.slice(pos, m.index), false);
    push(m[1], true);
    pos = m.index + m[0].length;
  }
  push(plain.slice(pos), false);
  return spans;
}

/** Prosty Markdown opisu wydania na bloki: nagłówki `#`, punkty `-`/`*`/`+`, akapity (linie łączone spacją). */
export function parseMarkdown(md: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ type: 'paragraph', spans: parseInline(paragraph.join(' ')) });
    paragraph = [];
  };
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    const bullet = /^[-*+]\s+(.*)$/.exec(line);
    if (!line) flush();
    else if (heading) {
      flush();
      blocks.push({ type: 'heading', spans: parseInline(heading[1].trim()) });
    } else if (bullet) {
      flush();
      blocks.push({ type: 'bullet', spans: parseInline(bullet[1]) });
    } else paragraph.push(line);
  }
  flush();
  return blocks;
}

/** Bez sekcji o nagłówku `title` (do następnego nagłówka), np. „Instalacja”, zbędnej po aktualizacji. */
export function dropSection(blocks: Block[], title: string): Block[] {
  const key = title.toLowerCase();
  let skipping = false;
  return blocks.filter((b) => {
    if (b.type === 'heading') skipping = b.spans.map((s) => s.text).join('').trim().toLowerCase() === key;
    return !skipping;
  });
}
