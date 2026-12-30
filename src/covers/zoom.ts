/** Punkt na ekranie albo wymiary – w jednostkach układu (dp). */
export interface Point {
  x: number;
  y: number;
}
export interface Size {
  width: number;
  height: number;
}
/** Położenie obrazu: przesunięcie środka względem środka ekranu i skala wokół środka obrazu. */
export interface Zoom extends Point {
  scale: number;
}

export const NO_ZOOM: Zoom = { x: 0, y: 0, scale: 1 };
export const MAX_SCALE = 5;
export const DOUBLE_TAP_SCALE = 2.5;

const between = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Rozmiar obrazu wpisanego w ekran bez przycinania. */
export function fitInside(image: Size, view: Size): Size {
  const ratio = Math.min(view.width / image.width, view.height / image.height);
  return { width: image.width * ratio, height: image.height * ratio };
}

/** Nie pozwala odsunąć krawędzi obrazu od krawędzi ekranu; obraz mniejszy od ekranu stoi pośrodku. */
function keepInView(zoom: Zoom, fitted: Size, view: Size): Zoom {
  const maxX = Math.max(0, (fitted.width * zoom.scale - view.width) / 2);
  const maxY = Math.max(0, (fitted.height * zoom.scale - view.height) / 2);
  return { scale: zoom.scale, x: between(zoom.x, 0 - maxX, maxX), y: between(zoom.y, 0 - maxY, maxY) };
}

/** Zmienia skalę tak, żeby punkt obrazu spod `from` znalazł się pod `to`. */
function zoomTo(zoom: Zoom, scale: number, from: Point, to: Point, fitted: Size, view: Size): Zoom {
  const next = between(scale, 1, MAX_SCALE);
  const factor = next / zoom.scale;
  const cx = view.width / 2;
  const cy = view.height / 2;
  return keepInView(
    { scale: next, x: to.x - cx - factor * (from.x - cx - zoom.x), y: to.y - cy - factor * (from.y - cy - zoom.y) },
    fitted,
    view,
  );
}

const middle = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Ruch palców między dwoma kolejnymi zdarzeniami: jeden palec przesuwa, dwa powiększają i przesuwają. Gdy liczba
 * palców się zmieniła, obraz zostaje w miejscu (bez skoku), a następne zdarzenie liczy się od nowych pozycji.
 */
export function moveFingers(zoom: Zoom, before: Point[], after: Point[], fitted: Size, view: Size): Zoom {
  if (before.length !== after.length || after.length === 0) return zoom;
  if (after.length === 1) return zoomTo(zoom, zoom.scale, before[0], after[0], fitted, view);
  const spread = distance(before[0], before[1]);
  const factor = spread > 0 ? distance(after[0], after[1]) / spread : 1;
  return zoomTo(zoom, zoom.scale * factor, middle(before[0], before[1]), middle(after[0], after[1]), fitted, view);
}

/** Dwukrotne stuknięcie: powiększa w tym miejscu albo wraca do całej okładki. */
export function doubleTap(zoom: Zoom, at: Point, fitted: Size, view: Size): Zoom {
  return zoom.scale > 1 ? NO_ZOOM : zoomTo(zoom, DOUBLE_TAP_SCALE, at, at, fitted, view);
}
