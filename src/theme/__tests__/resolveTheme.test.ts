import { resolveTheme } from '../resolveTheme';
import { THEMES } from '../themes';

test('auto bierze motyw systemu', () => {
  expect(resolveTheme('auto', 'dark').name).toBe('dark');
  expect(resolveTheme('auto', 'light').name).toBe('light');
});

test('auto bez informacji z systemu → jasny', () => {
  expect(resolveTheme('auto', null).name).toBe('light');
  expect(resolveTheme('auto', undefined).name).toBe('light');
});

test('wybrany motyw wygrywa z systemem', () => {
  expect(resolveTheme('pink', 'dark').name).toBe('pink');
  expect(resolveTheme('light', 'dark').name).toBe('light');
  expect(resolveTheme('dark', 'light').name).toBe('dark');
});

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};

test.each(Object.values(THEMES).map((t) => [t.name, t] as const))(
  'motyw %s: czytelny tekst (kontrast ≥ 4.5)',
  (_n, t) => {
    const c = t.colors;
    for (const bg of [c.background, c.surface]) {
      expect(contrast(c.text, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.textMuted, bg)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(c.onPrimary, c.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.warningText, c.warningBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.danger, c.surface)).toBeGreaterThanOrEqual(4.5);
  },
);
