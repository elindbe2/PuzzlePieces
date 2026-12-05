import { createStore, del, get, set } from 'idb-keyval';
import type { KeyValueStore } from '../core/persistence';

/** IndexedDB-backed store (database "puzzlepieces", object store "saves"). */
export function idbStore(): KeyValueStore {
  const store = createStore('puzzlepieces', 'saves');
  return {
    get: (k) => get(k, store),
    set: (k, v) => set(k, v, store),
    del: (k) => del(k, store),
  };
}
