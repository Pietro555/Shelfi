import { NetworkError } from '@/musicbrainz/client';
import { OfflineError } from '@/offline/offlineMode';

import { fillEach, type FillOutcome } from '../fillEach';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

/** Uruchamia przebieg i przewija zegar przez wszystkie przerwy. */
async function finish<T>(run: Promise<T>): Promise<T> {
  await jest.advanceTimersByTimeAsync(120_000);
  return run;
}

/** Praca, która dla danej pozycji najpierw rzuca podane błędy, a potem się udaje. */
function flaky(errors: Record<string, unknown[]>) {
  const calls: string[] = [];
  const work = async (item: string): Promise<FillOutcome> => {
    calls.push(item);
    const e = errors[item]?.shift();
    if (e) throw e;
    return 'filled';
  };
  return { calls, work };
}

const down = () => new NetworkError('nie odpowiada');

test('pozycja z chwilowym błędem sieci wraca po pozostałych i nie liczy się jako nieudana', async () => {
  const { calls, work } = flaky({ a: [down()] });
  const report = await finish(fillEach(['a', 'b'], work));
  expect(calls).toEqual(['a', 'b', 'a']);
  expect(report).toEqual({ missing: 2, filled: 2, noImage: 0, failed: 0, lastError: null });
});

test('po dwóch ponowieniach pozycja jest nieudana z powodu połączenia', async () => {
  const { calls, work } = flaky({ a: [down(), down(), down(), down()] });
  const report = await finish(fillEach(['a'], work));
  expect(calls).toEqual(['a', 'a', 'a']);
  expect(report).toMatchObject({ filled: 0, failed: 1, noConnection: 1, lastError: 'nie odpowiada' });
});

test('przed ponowieniem jest przerwa', async () => {
  const { calls, work } = flaky({ a: [down()] });
  const run = fillEach(['a'], work);
  await jest.advanceTimersByTimeAsync(2_000);
  expect(calls).toEqual(['a']);
  await finish(run);
  expect(calls).toEqual(['a', 'a']);
});

test.each([
  ['inny błąd', new Error('HTTP 403')],
  ['tryb offline', new OfflineError()],
])('%s nie jest ponawiany', async (_name, error) => {
  const { calls, work } = flaky({ a: [error] });
  const report = await finish(fillEach(['a'], work));
  expect(calls).toEqual(['a']);
  expect(report).toEqual({ missing: 1, filled: 0, noImage: 0, failed: 1, lastError: error.message });
});

test('gdy serwer nadal nie działa, ponawianie kończy się po trzech błędach pod rząd', async () => {
  const items = ['a', 'b', 'c', 'd', 'e'];
  const { calls, work } = flaky(Object.fromEntries(items.map((i) => [i, [down(), down(), down()]])));
  const report = await finish(fillEach(items, work));
  expect(calls).toEqual([...items, 'a', 'b', 'c']);
  expect(report).toMatchObject({ failed: 5, noConnection: 5 });
});

test('postęp podczas ponawiania nie liczy pozycji, które jeszcze czekają', async () => {
  const progress: string[] = [];
  const { work } = flaky({ a: [down()] });
  await finish(fillEach(['a', 'b'], work, (done, total) => progress.push(`${done}/${total}`)));
  expect(progress).toEqual(['0/2', '1/2', '2/2', '1/2', '2/2']);
});

test('przerwanie w trakcie przerwy kończy przebieg od razu, a czekające zostają nieudane', async () => {
  let stop = false;
  const { calls, work } = flaky({ a: [down()] });
  const run = fillEach(['a'], work, undefined, () => stop);
  await jest.advanceTimersByTimeAsync(500);
  stop = true;
  await jest.advanceTimersByTimeAsync(1_000);
  expect(await run).toMatchObject({ failed: 1, noConnection: 1 });
  expect(calls).toEqual(['a']);
});
