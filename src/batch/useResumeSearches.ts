import { useEffect } from 'react';

import { useDb } from '@/db/DbProvider';

import { batchStore } from './batchStore';
import { resumeSearches } from './resolveItem';
import { resolveDeps } from './services';

/** Po starcie dokańcza wyszukiwania z listy skanów przerwane zamknięciem aplikacji. */
export function useResumeSearches(): void {
  const db = useDb();
  useEffect(() => {
    void resumeSearches(batchStore, resolveDeps(db));
  }, [db]);
}
