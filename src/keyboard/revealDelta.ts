/**
 * O ile przewinąć (w pikselach, dodatnio = w dół treści), żeby pole [top, bottom] znalazło się w widocznym
 * obszarze [visibleTop, visibleBottom] z marginesem. Wszystkie współrzędne w tym samym układzie (okno).
 * Pole wyższe niż obszar: pokazujemy jego górę, bo tam zaczyna się pisanie.
 */
export function revealDelta(p: {
  top: number;
  bottom: number;
  visibleTop: number;
  visibleBottom: number;
  margin: number;
}): number {
  const { top, bottom, visibleTop, visibleBottom, margin } = p;
  const showTop = top - margin - visibleTop;
  if (bottom - top + 2 * margin > visibleBottom - visibleTop) return showTop;
  if (bottom + margin > visibleBottom) return bottom + margin - visibleBottom;
  if (showTop < 0) return showTop;
  return 0;
}
