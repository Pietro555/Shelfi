import { dropSection, parseMarkdown, parseInline } from '../markdown';

test('nagłówki, punkty i akapity (CRLF z GitHuba)', () => {
  const md = 'Krótki opis\r\nw dwóch liniach.\r\n\r\n## Nowości\r\n- **Ulubione**: serduszko.\r\n* drugi punkt\r\n\r\n### Mniejszy';
  expect(parseMarkdown(md)).toEqual([
    { type: 'paragraph', spans: [{ text: 'Krótki opis w dwóch liniach.', bold: false }] },
    { type: 'heading', spans: [{ text: 'Nowości', bold: false }] },
    {
      type: 'bullet',
      spans: [
        { text: 'Ulubione', bold: true },
        { text: ': serduszko.', bold: false },
      ],
    },
    { type: 'bullet', spans: [{ text: 'drugi punkt', bold: false }] },
    { type: 'heading', spans: [{ text: 'Mniejszy', bold: false }] },
  ]);
});

test('kod i linki jako zwykły tekst, niedomknięte ** zostaje', () => {
  expect(parseInline('Pobierz `shelfi-1.2.1.apk` z [Releases](https://x.test) **ok** a **nie')).toEqual([
    { text: 'Pobierz shelfi-1.2.1.apk z Releases ', bold: false },
    { text: 'ok', bold: true },
    { text: ' a **nie', bold: false },
  ]);
});

test('pusta treść – brak bloków', () => {
  expect(parseMarkdown('  \n\n')).toEqual([]);
});

test('dropSection usuwa sekcję do następnego nagłówka', () => {
  const blocks = parseMarkdown('## Poprawki\n- a\n## Instalacja\nPobierz plik.\n- b\n## Inne\n- c');
  expect(dropSection(blocks, 'Instalacja').map((b) => b.spans[0].text)).toEqual(['Poprawki', 'a', 'Inne', 'c']);
});
