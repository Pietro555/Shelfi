import { FetchError } from 'expo/src/winter/fetch/FetchErrors';

import { extrasQueueDeps, fillAllDeps } from '@/enrich/services';
import { NetworkError } from '@/musicbrainz/client';
import { appLog } from '@/log/log';

import { findDiscImage } from '../services';

const realFetch = globalThis.fetch;
const mockFetch = (f: typeof fetch) => void (globalThis.fetch = f);
afterEach(() => {
  globalThis.fetch = realFetch;
  jest.useRealTimers();
  appLog.clear();
});

const response = (status: number, body: string) =>
  ({ status, ok: status < 400, text: async () => body, json: async () => JSON.parse(body) }) as Response;

test('brak sieci zgłoszony przez fetch z Expo (FetchError) to NetworkError', async () => {
  mockFetch(async () => {
    throw new FetchError('java.net.UnknownHostException');
  });
  await expect(findDiscImage('r1')).rejects.toBeInstanceOf(NetworkError);
});

test('połączenie zerwane w trakcie czytania odpowiedzi to też NetworkError', async () => {
  const broken = async () => {
    throw new FetchError('Software caused connection abort');
  };
  mockFetch(async () => ({ status: 200, ok: true, text: broken, json: broken }) as unknown as Response);
  await expect(findDiscImage('r1')).rejects.toBeInstanceOf(NetworkError);
});

test('404 = brak obrazów, a HTTP 403 i zepsuty JSON nie są błędem sieci', async () => {
  mockFetch(async () => response(404, ''));
  expect(await findDiscImage('r1')).toBeNull();
  for (const r of [response(403, ''), response(200, '<html>')]) {
    mockFetch(async () => r);
    const error = await findDiscImage('r1').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(NetworkError);
  }
});

test.each([
  ['podgląd', () => findDiscImage('r1'), 8_000],
  ['kolejka w tle', () => extrasQueueDeps.findDiscImage('r1'), 20_000],
  ['„Uzupełnij wszystko”', () => fillAllDeps.findDiscImage('r1'), 20_000],
])('limit czasu listy obrazów: %s', async (_name, ask, limit) => {
  jest.useFakeTimers();
  let aborted = false;
  mockFetch(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        init!.signal!.addEventListener('abort', () => {
          aborted = true;
          reject(new FetchError('Fetch request has been canceled'));
        });
      }),
  );
  const result = ask().catch((e: unknown) => e);
  await jest.advanceTimersByTimeAsync(limit - 1);
  expect(aborted).toBe(false);
  await jest.advanceTimersByTimeAsync(1);
  expect(aborted).toBe(true);
  expect(await result).toMatchObject({ name: 'NetworkError', message: 'Cover Art Archive nie odpowiada' });
});
