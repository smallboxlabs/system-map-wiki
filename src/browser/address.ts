// The address of the page. Everything on the map has one of its own, so it can be sent to somebody, and the browser's Back works.

import { useSyncExternalStore } from "react";
import { ON_THE_MAP, OPENS_A_FILE } from "./from-a-file.ts";
import { type Looks, looksIn, withLooks } from "./looks.ts";
import { BEFORE, IS_SENT } from "./sent.ts";
import { addressIn, linkTo, pageOnly } from "./where.ts";

/** What every link on this page begins with, and nothing else here knows it. On the hub it is the # and the key: so where on a map somebody is, the hub never hears. The same goes for a map from a file. */
const FOLDER = OPENS_A_FILE ? ON_THE_MAP : IS_SENT ? BEFORE : "";
const here = () => addressIn(FOLDER, FOLDER ? window.location.hash || "#" : window.location.pathname + window.location.search);
/** How the address has said that the map should look when somebody came here, and what they have changed since. Every address on this page ends with it: so it is still there when they load the page again, keep its address, or open another place of the map in a window of its own. */
let said = looksIn(here() ?? "/");
/** What stands in a link to an address of the wiki, such as "/arrows/save-this". */
export const hrefOf = (address: string): string => linkTo(FOLDER, withLooks(address, said));
/** And the address that a link leads to. Null, when it leads out of the wiki. */
export function addressAt(link: Element | null | undefined): string | null {
  const address = addressIn(FOLDER, link?.getAttribute("href") ?? "");
  return address === null ? null : pageOnly(address);
}

const listening = new Set<() => void>();
const now = () => pageOnly(here() ?? "/");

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
/**
 * Every place where somebody was in this window has something in its memory of them. Where nothing is, they have just come with an address that they have typed or pasted,
 * and that one says how the map should look, or that it is up to them. When they only go back to a place, the map goes on looking as it does now.
 */
const wasHere = () => window.history.state !== null;
if (!wasHere()) window.history.replaceState({}, "");
window.addEventListener("popstate", () => {
  const address = here();
  if (address === null) return;
  const its = looksIn(address);
  if (!wasHere()) {
    said = its;
    window.history.replaceState({}, "");
  } else if (withLooks("/", its) !== withLooks("/", said)) window.history.replaceState(window.history.state, "", hrefOf(pageOnly(address)));
});

export const useAddress = (): string => useSyncExternalStore(listen, now);

/** How the address says that the map should look. Null: it says nothing, and then it is up to whoever sits here. */
export const useSaid = (): Looks | null => useSyncExternalStore(listen, () => said);
/** They see it in another way from now on, and the address says that one. */
export function sayLooks(looks: Looks): void {
  said = looks;
  window.history.replaceState(window.history.state, "", hrefOf(now()));
  tellAll();
}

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
/** And it looks as it did there, or from now on as something has said that came after it. */
export function toTheMap(looks: Looks | null = said): void {
  said = looks;
  window.history.pushState({}, "", hrefOf("/"));
  tellAll();
}
export const toAnotherFile = (): void => (window.history.pushState({}, "", window.location.pathname), tellAll());
