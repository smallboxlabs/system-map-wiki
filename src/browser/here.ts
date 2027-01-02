// What everything on the page has to know: the map, the questions, which of it is open, and what has come since somebody opened it.

import { createContext, use } from "react";
import { partNamed, type Question, type SystemMap, type Texts } from "../core/index.ts";
import { hrefOf } from "./address.ts";
import type { Inside } from "../links/index.ts";
import type { ItsLink } from "./at-this-link.ts";
import type { Drawings, ItsFile } from "./beside.ts";
import type { Looks } from "./looks.ts";
import type { Ways } from "./server.ts";
import type { Since } from "./since.ts";

export type Here = {
  map: SystemMap;
  questions: readonly Question[];
  /** Can others open this wiki too, and see what somebody writes here? */
  shared: boolean;
  /** The name that the team's login gives whoever sits here. Empty when names are typed. */
  you: string;
  /** Can they send the map from here? Then a window opens for that, on this computer. */
  canShare: boolean;
  /** The day on which somebody has sent this map, or has written it into a file: "2026-12-30". Empty, when it is a project's own. */
  sent: string;
  /** Which version of the map that is. Null, when nobody has counted. */
  number: number | null;
  /** Has somebody sent it to try? Then what people write here stays on this page, and nobody else sees it. */
  toTry: boolean;
  /** The link to ask that somebody has opened. Null, when it was another one, or none. */
  link: ItsLink | null;
  /** What is known of the file in which it came. Null, when it came in another way. */
  file: ItsFile | null;
  /** Somebody has taken the map along with everything that they have asked here. So nothing is lost when they close this page. */
  onTaken: () => void;
  /** The links that lie in its boxes, when it was opened with one. */
  inside: Inside;
  /** The server at which everybody has to sign in who gets a link to this map. Empty, when there is none. */
  login: string;
  /** The box whose door somebody has just clicked, when a map of its own is behind it. Its page goes there at once, and says so, because that happens only once. */
  enters: string;
  onEntered: () => void;
  /** What somebody can do here with a question. Null in a map that was only sent to look at. */
  ways: Ways | null;
  /** All pictures of such a map. They were drawn beside the page already. */
  drawings: Drawings | null;
  /** The files of such a map, for whoever saves it. */
  texts: Texts | null;
  /** Could everything in the map's files be read? When not, whoever takes a picture along hears it too. */
  isWhole: boolean;
  /** The page of the map that is open: "arrows/save-this". Nothing is the first page. */
  open: string;
  /** The question that is open there, by its name. */
  question: string;
  /** The part whose inside the picture shows. */
  part: string | null;
  /** What is different on the map since whoever sits here was here last. */
  since: Since;
  /** Has somebody asked it, or answered it, since then? */
  isNew: (question: Question) => boolean;
  /** Was it asked in this browser? */
  isMine: (question: Question) => boolean;
  /** What a step leads to that somebody points at right now. The picture lights it up. */
  lit: readonly string[];
  /** How whoever sits here wants to see the picture. This browser remembers it for each map. */
  looks: Looks;
  onLooks: (looks: Looks) => void;
  /** On paper, on whose picture every page of the map is said in full. On the screen there is no such thing. */
  paper: ReadonlyMap<string, string> | null;
};

export const HereContext = createContext<Here | null>(null);
export const useHere = (): Here => use(HereContext)!;

export const titleOf = (map: SystemMap, part: string) => partNamed(map, part)?.title ?? part;

/** Where a link to a page of the map leads: to its address, and on paper to its place there, when it has one. */
export function useLinks() {
  const { paper } = useHere();
  return (page: string, address = `/${page}`) => (!paper ? hrefOf(address) : paper.has(page) ? `#${page}` : undefined);
}

/** Can somebody ask here? When their link has ended, the ways are still there for what they have typed, but nothing gets through any more. */
export const canAsk = ({ ways, link }: Here): boolean => ways !== null && link?.is !== "shut";

/** The day it is for whoever sits here. */
export const todayInWords = (): string => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date());

export const some = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
