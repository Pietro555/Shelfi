import { createScanGate } from '@/barcode/scanGate';

const A = '5099750442227';
const B = '0724384260521';

test('pojedynczy odczyt nie wystarcza, drugi identyczny akceptuje', () => {
  const gate = createScanGate();
  expect(gate.accept(A)).toBeNull();
  expect(gate.accept(A)).toBe(A);
});

test('niepoprawny kod (zła cyfra kontrolna, QR, EAN-8) jest ignorowany i nie liczy się do serii', () => {
  const gate = createScanGate();
  expect(gate.accept('5099750442228')).toBeNull();
  expect(gate.accept('https://x')).toBeNull();
  expect(gate.accept('96385074')).toBeNull();
  expect(gate.accept(A)).toBeNull();
  expect(gate.accept(A)).toBe(A);
});

test('inny kod przerywa serię', () => {
  const gate = createScanGate();
  expect(gate.accept(A)).toBeNull();
  expect(gate.accept(B)).toBeNull();
  expect(gate.accept(A)).toBeNull();
  expect(gate.accept(A)).toBe(A);
});

test('po akceptacji kolejne odczyty dają null aż do reset()', () => {
  const gate = createScanGate();
  gate.accept(A);
  expect(gate.accept(A)).toBe(A);
  expect(gate.accept(A)).toBeNull();
  expect(gate.accept(A)).toBeNull();
  gate.reset();
  expect(gate.accept(A)).toBeNull();
  expect(gate.accept(A)).toBe(A);
});

test('spacje wokół odczytu są obcinane', () => {
  const gate = createScanGate();
  expect(gate.accept(` ${A} `)).toBeNull();
  expect(gate.accept(` ${A} `)).toBe(A);
});
