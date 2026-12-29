// How wide the window is, as far as the page has to know. The same widths stand in style.css.

import { useSyncExternalStore } from "react";

/** Does the page stand under the map, and not beside it? */
export const useNarrow = isAsNarrowAs(960);
/** Is it a phone that somebody holds upright? Then the boxes stand under each other. */
export const usePhone = isAsNarrowAs(600);

function isAsNarrowAs(width: number): () => boolean {
  const query = window.matchMedia(`(max-width: ${width}px)`);
  const listen = (tell: () => void) => {
    query.addEventListener("change", tell);
    return () => query.removeEventListener("change", tell);
  };
  return () => useSyncExternalStore(listen, () => query.matches);
}
