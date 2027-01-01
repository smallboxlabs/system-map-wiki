// What both halves of the page with somebody's maps are made of: the browser that a computer of theirs has let in, and the one in which their own key lies.

import { type ReactNode, useState } from "react";
import { nameIn } from "../core/index.ts";
import { type Asked, hubOfPage, type InABrowser, isInvitation, type Link, linkTo, mineThere, myMaps, type No, readLink, toConnect, wantedThere, whatItIs, whenOver } from "../links/index.ts";
import { Cannot } from "./Fields.tsx";
import { type Connected, type Kept, keptHere } from "./kept.ts";
import { today } from "./today.ts";

/** The hub to which this page belongs. It can ask no other one. */
export const HERE = hubOfPage(window.location.origin);
export const whyIn = (e: unknown): string => (e instanceof Error ? e.message : String(e));
export const mineWith = (its: InABrowser) => mineThere(its, HERE, today());

/** What this browser is called, and whether somebody has put the page on the home screen of their phone. */
export const ITS_NAME = whatItIs(navigator.userAgent, navigator.maxTouchPoints > 1);
export const isOnTheHomeScreen = matchMedia("(display-mode: standalone)").matches;
/** As Apple says it: Safari forgets what a page has kept when nobody has opened it for seven days, and a page on the home screen keeps it. */
export const OnAnIPhone = ({ children }: { children: ReactNode }) => (/ on an iP/.test(ITS_NAME) && !isOnTheHomeScreen ? <p className="quiet">{children}</p> : null);

/* ---------- what stands here ---------- */

/**
 * What stands here: nothing yet, what somebody can do in a browser that knows nothing, the button to connect it, an invitation, their maps, or the question that
 * they answer when they have typed their spare key. "isAgain": it is connected already, and somebody has opened one more code. "wants": they have come through a box
 * of another map, and this is the address of the one inside it.
 */
export type Now =
  | { is: "nothing yet" }
  | { is: "out"; says?: string | undefined; wants?: string | undefined }
  | { is: "asked"; open: string }
  | { is: "invited"; link: Link; its: Kept | null; says?: string | undefined }
  | { is: "in"; its: Connected; isAgain?: boolean; says?: string | undefined }
  | { is: "mine"; its: InABrowser; says?: string | undefined }
  | { is: "back"; its: InABrowser; typed: string };
export type Goes = (now: Now) => void;

const FOR_WHOEVER_HAS_A_PLACE = "That map opens here for whoever has a place at it.";
const NOT_THEIRS = "That map isn't among yours. Whoever keeps it can invite you.";
const HAS_ITS_OWN = "Your own key lies in this browser, so no computer can let it in. Type your spare key on that computer first. Then this browser is out, and you connect it there.";

/** With what this browser opens the map at that address. Null: it isn't among theirs. When nobody can tell right now, this throws. */
export async function linkInto(address: string, its: Kept): Promise<string | null> {
  if ("mine" in its) {
    const mine = mineWith(its.mine);
    return (await mine.all()).some((one) => one.address === address) ? (await mine.linkToOpen(address)).link : null;
  }
  const maps = (await myMaps(its.key, HERE))?.maps;
  const one = maps?.find((one) => one.address === address);
  if (!maps || one?.link === null) throw new Error("It doesn't open here right now.");
  return one?.link ?? null;
}

/** By what lies in this browser, and by what stands in the address. "says" is what has just happened. */
export async function whatStandsHere(says?: string): Promise<Now> {
  const { hash } = window.location;
  const [its, open, link, wants] = [await keptHere(), toConnect(hash), theInvitationIn(hash), wantedThere(hash, HERE.address)];
  if (link) return "cannot" in link ? { is: "out", says: link.cannot } : { is: "invited", link, its, says };
  const own = wants && its && (await linkInto(wants.address, its).catch(() => "")); // then their maps stand here, and say themselves what is wrong
  const opens = own || (wants?.link && linkTo(wants.link)); // everybody else gets in with the link that came along
  if (opens) return window.location.replace(opens), { is: "nothing yet" }; // and the way back leads to where they have clicked
  if (!its) return open ? { is: "asked", open } : { is: "out", says: wants ? FOR_WHOEVER_HAS_A_PLACE : says, wants: wants?.address };
  if (own === null && wants) return clearAddress(), whatStandsHere(NOT_THEIRS);
  if ("mine" in its) return open && (await whenOver(its.mine, HERE).catch(() => null)) ? { is: "asked", open } : { is: "mine", its: its.mine, says: open ? HAS_ITS_OWN : says };
  const isAnother = open !== null && its.waits !== undefined && its.waits.open !== open; // they have made a new code, and this browser still waits with the old one
  return isAnother ? { is: "asked", open } : { is: "in", its, isAgain: open !== null && !its.waits && !isOnTheHomeScreen, says };
}

/** An invitation, wherever it stands in this. Null: there is none. */
export function theInvitationIn(text: string): Link | No | null {
  const link = readLink(text);
  if ("cannot" in link || !isInvitation(link.secret)) return null;
  return link.hub === HERE.address ? link : { cannot: `This invitation belongs to another place, ${new URL(link.hub).host}. Open its own link.` };
}
/** What stood behind the # has done what it is for, or somebody doesn't want it now. */
export const clearAddress = (): void => window.history.replaceState(null, "", window.location.pathname);

/* ---------- one map ---------- */

const talk = ({ questions, fresh }: Asked) => [questions && `${questions} ${questions === 1 ? "question" : "questions"}`, fresh && `${fresh} new`].filter(Boolean).join(", ");

/** The whole line is a button, and no link: whoever keeps a finger on a link gives it away with everything that is in it. "opens" gives the address with which this browser opens the map, and with "signIn" they can have to sign in there first. */
export function OneMap({ name, asked, signIn, opens }: { name: string; asked: Asked | null | undefined; signIn?: string | null | undefined; opens: () => Promise<string> }) {
  const [isBusy, setIsBusy] = useState(false);
  const [cannot, setCannot] = useState("");
  const open = async () => {
    if (isBusy) return;
    setIsBusy(true);
    await opens().then((link) => (setCannot(""), window.location.assign(link)), (e: unknown) => setCannot(whyIn(e)));
    setIsBusy(false); // whoever comes back to this page finds it as it was
  };
  return (
    <li>
      <button className="map" aria-disabled={isBusy} onClick={() => void open()}>
        <b>{nameIn(name)}</b>
        {asked && <span className={asked.fresh ? "new" : ""}>{talk(asked)}</span>}
        {signIn && <span>Asks for the login at {signIn}</span>}
      </button>
      <Cannot says={cannot} />
    </li>
  );
}

/** One that doesn't open here. "children" says why, and what somebody can do. */
export const ClosedMap = ({ name, children }: { name: string; children: ReactNode }) => (
  <li>
    <b>{nameIn(name)}</b>
    {children}
  </li>
);
