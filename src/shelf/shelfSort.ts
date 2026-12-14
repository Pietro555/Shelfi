import { choiceSetting } from '@/settings/kvStore';

import { DEFAULT_FILTER, SORT_LABEL, type ShelfSort } from './filterShelf';

/** Sortowanie półki zapamiętane na telefonie (np. „Moja kolejność” zostaje po ponownym otwarciu). */
const setting = choiceSetting<ShelfSort>(
  'shelfi.shelfSort',
  Object.keys(SORT_LABEL) as ShelfSort[],
  DEFAULT_FILTER.sort,
);

export const loadShelfSort = setting.load;
export const saveShelfSort = setting.save;
export const loadShelfSortAsync = setting.loadAsync;
