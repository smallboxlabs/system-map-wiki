// The address of the page. Everything on the map has one of its own, so it can be sent to somebody, and the browser's Back works.

import { useSyncExternalStore } from "react";
import { ON_THE_MAP, OPENS_A_FILE } from "./from-a-file.ts";
import { BEFORE, IS_SENT } from "./sent.ts";
import { addressIn, linkTo } from "./where.ts";

/** What every link on this page begins with, and nothing else here knows it. On the hub it is the # and the key: so where on a map somebody is, the hub never hears. The same goes for a map from a file. */
const FOLDER = OPENS_A_FILE ? ON_THE_MAP : IS_SENT ? BEFORE : "";
/** What stands in a link to an address of the wiki, such as "/arrows/save-this". */
export const hrefOf = (address: string): string => linkTo(FOLDER, address);
/** And the address that a link leads to. Null, when it leads out of the wiki. */
export const addressAt = (link: Element | null | undefined): string | null => addressIn(FOLDER, link?.getAttribute("href") ?? "");

const listening = new Set<() => void>();
const here = () => addressIn(FOLDER, FOLDER ? window.location.hash || "#" : window.location.pathname + window.location.search);
const now = () => here() ?? "/";

function listen(tell: () => void) {
  listening.add(tell);
  window.addEventListener("popstate", tell);
  return () => {
    listening.delete(tell);
    window.removeEventListener("popstate", tell);
  };
}

/** Somebody puts another link into this window, and only its key is different: a browser takes that for the same page, so it has to be told to begin again. */
if (IS_SENT) window.addEventListener("hashchange", () => here() === null && window.location.reload());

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

const tellAll = () => listening.forEach((tell) => tell());

export function go(address: string, view: View = viewNow(), under?: Under): void {
  if (now() !== address || viewNow() !== view) window.history.pushState({ view, under }, "", hrefOf(address));
  tellAll();
}

/** At the address for files: does the map stand there, or the place where somebody opens one? */
export const useIsOnTheMap = (): boolean => useSyncExternalStore(listen, () => here() !== null);
export const toTheMap = (): void => (window.history.pushState(null, "", ON_THE_MAP), tellAll());
export const toAnotherFile = (): void => (window.history.pushState(null, "", window.location.pathname), tellAll());
