import { batchSummary, statusLabel } from '../statusLabel';
import type { BatchItem } from '../batchStore';

const item = (p: Partial<BatchItem>): BatchItem => ({ id: '1', barcode: '5901234123457', status: 'searching', ...p });
const cand = { title: 'Abbey Road', artistCredit: 'The Beatles' } as never;

test('podpisy stanów pozycji', () => {
  expect(statusLabel(item({}))).toBe('Szukam…');
  expect(statusLabel(item({ status: 'found', candidate: cand }))).toBe('Znaleziono');
  expect(statusLabel(item({ status: 'many', candidates: [cand, cand] }))).toBe('Kilka wydań (2)');
  expect(statusLabel(item({ status: 'none' }))).toBe('Nie znaleziono');
  expect(statusLabel(item({ status: 'onShelf' }))).toBe('Już na półce');
  expect(statusLabel(item({ status: 'error', error: 'x' }))).toBe('Błąd');
  expect(statusLabel(item({ status: 'adding' }))).toBe('Dodaję…');
  expect(statusLabel(item({ status: 'added' }))).toBe('Dodano');
});

test('podsumowanie liczy pozycje według stanu', () => {
  const s = batchSummary([
    item({ status: 'found' }),
    item({ status: 'found' }),
    item({ status: 'many' }),
    item({ status: 'searching' }),
    item({ status: 'added' }),
  ]);
  expect(s).toMatchObject({ total: 5, found: 2, searching: 1, added: 1, needsChoice: 1 });
});
