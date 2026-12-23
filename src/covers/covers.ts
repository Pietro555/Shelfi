import { newId } from '@/db/id';

const CAA = 'https://coverartarchive.org';

/** Adresy okładki (~500 px) w kolejności prób: konkretne wydanie, potem grupa wydań. */
export function coverUrls(releaseMbid: string, releaseGroupMbid: string | null): string[] {
  const urls = [`${CAA}/release/${releaseMbid}/front-500`];
  if (releaseGroupMbid) {
    urls.push(`${CAA}/release-group/${releaseGroupMbid}/front-500`);
  }
  return urls;
}

/**
 * Pobiera pierwszą dostępną okładkę. `null` = okładki nie ma pod żadnym adresem. Gdy nie udało się pobrać żadnej,
 * a choć jeden adres skończył się błędem (serwer, sieć), rzuca ten błąd: warto spróbować później.
 */
export async function downloadCover(
  urls: string[],
  deps: { download: (url: string, fileName: string) => Promise<string | null> },
): Promise<string | null> {
  const fileName = `cover-${newId()}.jpg`;
  let failure: unknown = null;
  for (const url of urls) {
    try {
      const path = await deps.download(url, fileName);
      if (path) {
        return path;
      }
    } catch (e) {
      failure = e; // następny adres
    }
  }
  if (failure) throw failure;
  return null;
}
