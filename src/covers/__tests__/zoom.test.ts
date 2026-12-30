import { doubleTap, fitInside, MAX_SCALE, moveFingers, NO_ZOOM, type Point, type Zoom } from '../zoom';

const view = { width: 400, height: 800 };
const fitted = { width: 400, height: 400 };
const p = (x: number, y: number): Point => ({ x, y });

/** Miejsce na ekranie, w którym leży punkt obrazu widoczny bez powiększenia pod `at`. */
const onScreen = (z: Zoom, at: Point) => p(200 + z.x + z.scale * (at.x - 200), 400 + z.y + z.scale * (at.y - 400));

test('fitInside: cały obraz mieści się na ekranie z zachowaniem proporcji', () => {
  expect(fitInside({ width: 500, height: 500 }, view)).toEqual({ width: 400, height: 400 });
  expect(fitInside({ width: 500, height: 2000 }, view)).toEqual({ width: 200, height: 800 });
});

test('szczypanie powiększa, a obraz zostaje pod palcami', () => {
  const z = moveFingers(NO_ZOOM, [p(150, 400), p(250, 400)], [p(50, 400), p(350, 400)], fitted, view);
  expect(z.scale).toBeCloseTo(3);
  expect(onScreen(z, p(150, 400)).x).toBeCloseTo(50);
  expect(onScreen(z, p(250, 400)).x).toBeCloseTo(350);
});

test('skala nie schodzi poniżej 1 ani powyżej maksimum', () => {
  const far = [p(0, 400), p(400, 400)];
  const near = [p(190, 400), p(210, 400)];
  expect(moveFingers(NO_ZOOM, far, near, fitted, view)).toEqual(NO_ZOOM);
  expect(moveFingers(NO_ZOOM, near, far, fitted, view).scale).toBe(MAX_SCALE);
});

test('jeden palec: bez powiększenia obraz stoi, po powiększeniu przesuwa się do krawędzi', () => {
  expect(moveFingers(NO_ZOOM, [p(200, 400)], [p(100, 300)], fitted, view)).toEqual(NO_ZOOM);
  const z = { x: 0, y: 0, scale: 3 };
  expect(moveFingers(z, [p(200, 400)], [p(250, 380)], fitted, view)).toEqual({ x: 50, y: -20, scale: 3 });
  // 400·3 = 1200: w poziomie można odsunąć o 400, w pionie o 200.
  expect(moveFingers(z, [p(0, 0)], [p(4000, 4000)], fitted, view)).toEqual({ x: 400, y: 200, scale: 3 });
});

test('zmiana liczby palców nie rusza obrazu; dwa palce w jednym punkcie nie psują skali', () => {
  const z = { x: 10, y: 0, scale: 2 };
  expect(moveFingers(z, [p(0, 0), p(100, 0)], [p(100, 0)], fitted, view)).toBe(z);
  expect(moveFingers(z, [], [], fitted, view)).toBe(z);
  expect(moveFingers(z, [p(5, 5), p(5, 5)], [p(5, 5), p(90, 5)], fitted, view).scale).toBe(2);
});

test('dwukrotne stuknięcie powiększa w miejscu stuknięcia, a następne wraca do całości', () => {
  const z = doubleTap(NO_ZOOM, p(300, 400), fitted, view);
  expect(z.scale).toBe(2.5);
  expect(onScreen(z, p(300, 400))).toEqual(p(300, 400));
  expect(doubleTap(z, p(50, 50), fitted, view)).toEqual(NO_ZOOM);
});
