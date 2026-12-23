import { type AppLog, errorText } from './log';

/** Adres zapytania niezależnie od postaci argumentu `fetch`. */
function urlOf(input: Parameters<typeof fetch>[0]): string {
  if (typeof input === 'string') return input;
  return 'url' in input ? input.url : String(input);
}

/** `fetch`, który zapisuje w dzienniku wynik i czas każdego zapytania; odpowiedź i błąd przechodzą bez zmian. */
export function loggedFetch(inner: typeof fetch, log: AppLog, now: () => number = Date.now): typeof fetch {
  return async (input, init) => {
    const started = now();
    const url = urlOf(input);
    try {
      const res = await inner(input, init);
      const line = `HTTP ${res.status} ${url} (${now() - started} ms)`;
      if (res.ok) log.info('sieć', line);
      else log.warn('sieć', line);
      return res;
    } catch (e) {
      log.warn('sieć', `${errorText(e)} – ${url} (${now() - started} ms)`);
      throw e;
    }
  };
}
