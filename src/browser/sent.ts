// A map that somebody has sent. This page stands on the hub then, and its address is the link: it gets the locked map there, and opens it here, in the
// browser. The secret stands behind the #, and no browser sends that part to anybody.

import { useEffect, useState } from "react";
import { isAddress, isInvitation, type Link, linkHere, linkTo, linkToSayYes, NO_KEY } from "../links/index.ts";
import { atThisLink } from "./at-this-link.ts";
import type { Beside, Opens } from "./beside.ts";
import { whileInSight } from "./in-sight.ts";
import { keepBack, keepWindow, signedInHere, windowHere } from "./remembered.ts";
import type { Now, Wiki } from "./server.ts";
import { useThisPage } from "./this-page.ts";

// Some programs write the # as %23. A browser sends that along, and whoever copies the address again would spread it. So the page opens once more, as it should be
if (window.location.pathname.includes("%23")) window.location.replace(window.location.href.replace("%23", "#"));

const inTheAddress = whatStandsThere();
const link = "cannot" in inTheAddress ? null : inThisWindow(inTheAddress);
const noLink = "cannot" in inTheAddress ? inTheAddress.cannot : "";

// An invitation opens no map yet. Whoever says yes gets a key of their own, and that one never lies where maps open that strangers have made
const isAnInvitation = link !== null && isInvitation(link.secret);
if (isAnInvitation) window.location.replace(linkToSayYes(link));

/** Does this page stand on the hub, and has somebody sent this map? Then nobody can change it. */
export const IS_SENT: boolean = link !== null || noLink === NO_KEY;
/** Where this map stands in the hub. */
export const ADDRESS: string = link?.address ?? "";
/** Has somebody opened it from their own maps? Then they can have a place at those inside its boxes, too. */
export const IS_AMONG_THEIRS: boolean = link?.window !== undefined;
/** The link that somebody can give on: never their own way in. Empty, when they stand on the list of this map, and this window knows no link to it. */
export const TO_GIVE: string = link?.secret ? linkTo(link) : "";
/** Did they sign in at a company, to get in with it? Whoever they give it to has to do that, too. */
export const hasSignedIn = (): boolean => link !== null && signedInHere(link) !== undefined;
/** What every address on this page begins with. */
export const BEFORE = `#${link ? link.secret : ""}`;

/** Whoever is on the list of a map, and knows no link to it, has opened it with this window alone. When the page is loaded again, only this window knows that. */
function whatStandsThere(): ReturnType<typeof linkHere> {
  const read = linkHere(window.location);
  const address = window.location.pathname.split("/")[1] ?? "";
  const opened = "cannot" in read && isAddress(address) ? windowHere({ address, secret: "" }) : undefined;
  return opened ? { hub: window.location.origin, address, secret: "", window: opened } : read;
}

/** Whoever opens a map from their own list comes with one more secret, and when they have to sign in first, with where their computer waits for that. Both go out of the address at once, so nobody passes them on, and only this window remembers them. */
function inThisWindow(its: Link): Link {
  if (its.window) {
    keepWindow(its, its.window);
    if (its.back) keepBack(its.address, its.back);
    window.history.replaceState(window.history.state, "", window.location.href.replace(new RegExp(`~${its.window}(?:~\\d+\\.[\\w-]+)?`), ""));
    return its;
  }
  const opened = windowHere(its);
  return { ...its, ...(opened && { window: opened }) };
}

// Every link on this page has the key in it, and a browser puts it into whatever somebody pastes or drags. So only the words go along
if (IS_SENT) {
  document.addEventListener("dragstart", (e) => e.preventDefault());
  document.addEventListener("copy", (e) => {
    e.clipboardData?.setData("text/plain", String(getSelection()));
    e.preventDefault();
  });
}

export function useSent(): Wiki {
  const { now, newest, tell, ways } = useThisPage();
  const [there] = useState(() => (link && !isAnInvitation ? atThisLink(link, readBeside, tell) : null));
  useEffect(() => {
    if (!there) return tell({ trouble: noLink });
    return whileInSight(there.look);
  }, []);
  const [isOpen, its] = [now.all !== null, now.all?.link];
  useEffect(() => {
    if (isOpen && there) return whenSeen(there.wasOpened);
  }, [isOpen]);
  useEffect(() => {
    if (its?.is === "open") return whenSeen(() => there!.saw(its.last));
  }, [its?.is, its?.last]);
  return { ...now, askNow: async () => (await there?.look(), newest()), ways: there && its ? there.ways : ways };
}

const PATIENCE = 30_000; // a large map takes four seconds on a computer, and a phone can be six times slower
const TOO_LONG = "This map takes too long to read, so the page has stopped. Ask whoever has sent it for a smaller one.";
const NOT_READABLE = "This map can't be read. Ask whoever has sent it.";
const HALF_THERE = "A part of this page didn't arrive. Look whether you are online, and load it again.";

/** What this map says. It is read beside the page, so nobody sits in front of a window that stands still when somebody has made it so that this never ends. */
export const readBeside = (sent: Opens): Promise<Now> =>
  new Promise((done) => {
    const reader = new Worker(new URL("./beside.ts", import.meta.url));
    const end = (now: Now) => {
      clearTimeout(timer);
      reader.terminate();
      done(now);
    };
    const timer = setTimeout(() => end({ all: null, trouble: TOO_LONG }), PATIENCE);
    reader.addEventListener("message", ({ data }: MessageEvent<Beside>) => end({ all: { ...data, shared: false, you: "", canShare: false, sent: sent.day, number: sent.number ?? null, toTry: sent.toTry === true, inside: sent.inside ?? {}, link: null }, trouble: "" }));
    reader.addEventListener("error", (e) => end({ all: null, trouble: e.message ? NOT_READABLE : HALF_THERE })); // a browser gives a reason when it has begun, and none when it couldn't
    reader.postMessage(sent);
  });

/** A window that nobody has looked at yet is no visit, and a program that only looks after the page isn't one either. */
function whenSeen(tell: () => void): () => void {
  const look = () => {
    if (document.visibilityState !== "visible" || navigator.webdriver) return;
    stop();
    tell();
  };
  const stop = () => document.removeEventListener("visibilitychange", look);
  document.addEventListener("visibilitychange", look);
  look();
  return stop;
}

