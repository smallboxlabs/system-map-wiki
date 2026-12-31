// What this browser keeps, so that all maps of whoever it belongs to stand here: its key. It is one that no page can read, only use, so it stays in the
// browser's own database: whoever could read it would open the same maps somewhere else.

import type { Hidden, InABrowser } from "../links/index.ts";

/** "waits" is there from the moment at which somebody has clicked until their computer has let this browser in: where the two meet, the number that it shows, and until when that is good. */
export type Waiting = { open: string; number: string; until: number };
/** The key of this browser, when a computer of theirs has let it in. */
export type Connected = { key: Hidden; waits?: Waiting };
/** Or their own key, when they have only a browser. */
export type Kept = Connected | { mine: InABrowser };

const [DATABASE, STORE, IT] = ["system-map-wiki", "this browser", "its key"];

function inTheStore<Its>(mode: IDBTransactionMode, does: (store: IDBObjectStore) => IDBRequest<Its>): Promise<Its> {
  return new Promise((done, fails) => {
    const opens = indexedDB.open(DATABASE, 1);
    opens.onupgradeneeded = () => void opens.result.createObjectStore(STORE);
    opens.onerror = () => fails(opens.error as Error);
    opens.onsuccess = () => {
      const end = (then: () => void) => (opens.result.close(), then());
      try {
        const goes = opens.result.transaction(STORE, mode);
        const asks = does(goes.objectStore(STORE));
        goes.oncomplete = () => end(() => done(asks.result));
        goes.onabort = () => end(() => fails(goes.error ?? new Error("This browser keeps nothing.")));
      } catch (e) {
        end(() => fails(e as Error)); // some browsers can't keep a key at all
      }
    };
  });
}

export const keptHere = (): Promise<Kept | null> => inTheStore<Kept | undefined>("readonly", (store) => store.get(IT) as IDBRequest<Kept | undefined>).then((its) => its ?? null, () => null);
export const keepHere = async (its: Kept): Promise<void> => void (await inTheStore("readwrite", (store) => store.put(its, IT)));
export const forgetHere = async (): Promise<void> => void (await inTheStore("readwrite", (store) => store.delete(IT)).catch(() => {}));
