// The address of the page. Everything on the map has one of its own, so it can be sent to somebody, and the browser's Back works.

import { useSyncExternalStore } from "react";
import { addressIn, linkTo } from "./where.ts";

/** Only the example that everybody can try online stands in a folder of a website. Its links begin with that folder, and everything else on the page doesn't know it. */
const FOLDER = import.meta.env.BASE_URL.replace(/\/$/, "");
/** What stands in a link to an address of the wiki, such as "/arrows/save-this". */
export const hrefOf = (address: string): string => linkTo(FOLDER, address);
/** And the address that a link leads to. Null, when it leads out of the wiki. */
export const addressAt = (link: Element | null | undefined): string | null => addressIn(FOLDER, link?.getAttribute("href") ?? "");

const listening = new Set<() => void>();
const now = () => addressIn(FOLDER, window.location.pathname + window.location.search) ?? "/";

function listen(tell: () => void) {
  listening.add(tell);
  window.addEventListener("popstate", tell);
  return () => {
    listening.delete(tell);
    window.removeEventListener("popstate", tell);
  };
}

export const useAddress = (): string => useSyncExternalStore(listen, now);

/** What stands on the left. This and the next one aren't in the address: whoever is sent one sees the map. The browser's Back knows them all the same. */
export type View = "map" | "list" | "questions";
/** Where on the map somebody is, while a page stands beside it that is no part of it. */
type Under = string;

const kept = () => window.history.state as { view?: View; under?: Under } | null;
const viewNow = (): View => kept()?.view ?? "map";
const underNow = (): Under => kept()?.under ?? "/";
export const useView = (): View => useSyncExternalStore(listen, viewNow);
export const useUnder = (): Under => useSyncExternalStore(listen, underNow);

export function go(address: string, view: View = viewNow(), under?: Under): void {
  if (now() !== address || viewNow() !== view) window.history.pushState({ view, under }, "", hrefOf(address));
  for (const tell of listening) tell();
}
