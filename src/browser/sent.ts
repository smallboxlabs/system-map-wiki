// A map that somebody has sent. This page stands on the hub then, and its address is the link: it gets the locked map there, and opens it here, in the
// browser. The secret stands behind the #, and no browser sends that part to anybody.

import { useEffect, useState } from "react";
import { nameIn } from "../core/index.ts";
import { invitationInWords, isAddress, isInvitation, type Link, NO_KEY, readInvitation, readLink, type Sent } from "../links/index.ts";
import { type AtThisLink, atThisLink } from "./at-this-link.ts";
import type { Beside } from "./beside.ts";
import { keepWindow, windowHere } from "./remembered.ts";
import type { Now, Wiki } from "./server.ts";
import { useThisPage } from "./this-page.ts";

// Some programs write the # as %23. A browser sends that along, and whoever copies the address again would spread it. So the page opens once more, as it should be
if (window.location.pathname.includes("%23")) window.location.replace(window.location.href.replace("%23", "#"));

const inTheAddress = whatStandsThere();
const link = "cannot" in inTheAddress ? null : inThisWindow(inTheAddress);
const noLink = "cannot" in inTheAddress ? inTheAddress.cannot : "";

/** Does this page stand on the hub, and has somebody sent this map? Then nobody can change it. */
export const IS_SENT: boolean = link !== null || noLink === NO_KEY;
/** What every address on this page begins with. */
export const BEFORE = `#${link ? link.secret : ""}`;

/** Whoever is on the list of a map, and knows no link to it, has opened it with this window alone. When the page is loaded again, only this window knows that. */
function whatStandsThere(): ReturnType<typeof readLink> {
  const read = readLink(window.location.href);
  const address = window.location.pathname.split("/")[1] ?? "";
  const opened = "cannot" in read && isAddress(address) ? windowHere({ address, secret: "" }) : undefined;
  return opened ? { hub: window.location.origin, address, secret: "", window: opened } : read;
}

/** Whoever opens a map from their own list comes with one more secret. It goes out of the address at once, so nobody passes it on, and only this window remembers it. */
function inThisWindow(its: Link): Link {
  if (its.window) {
    keepWindow(its, its.window);
    window.history.replaceState(window.history.state, "", window.location.href.replace(`~${its.window}`, ""));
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
  const [there] = useState(() => (link && !isInvitation(link.secret) ? atThisLink(link, readBeside, tell) : null));
  useEffect(() => {
    if (link && !there) return void whatItOffers(link).then((trouble) => tell({ trouble }));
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

const TO_SAY_YES = "To say yes, type npx system-map-wiki open on your computer, and paste this link there. It works once, so give it to nobody else.";

/** An invitation shows no map yet, but whoever has got it reads what it is before they get themselves anything. */
async function whatItOffers(link: Link): Promise<string> {
  try {
    const its = await readInvitation(link);
    return `${invitationInWords({ ...its, called: nameIn(its.called), from: nameIn(its.from), name: nameIn(its.name) })} ${TO_SAY_YES}`;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

const PATIENCE = 30_000; // a large map takes four seconds on a computer, and a phone can be six times slower
const TOO_LONG = "This map takes too long to read, so the page has stopped. Ask whoever has sent it for a smaller one.";
const NOT_READABLE = "This map can't be read. Ask whoever has sent it.";
const HALF_THERE = "A part of this page didn't arrive. Look whether you are online, and load it again.";

/** What this map says. It is read beside the page, so nobody sits in front of a window that stands still when somebody has made it so that this never ends. */
export const readBeside = (sent: Sent): Promise<Now> =>
  new Promise((done) => {
    const reader = new Worker(new URL("./beside.ts", import.meta.url));
    const end = (now: Now) => {
      clearTimeout(timer);
      reader.terminate();
      done(now);
    };
    const timer = setTimeout(() => end({ all: null, trouble: TOO_LONG }), PATIENCE);
    reader.addEventListener("message", ({ data }: MessageEvent<Beside>) => end({ all: { ...data, shared: false, you: "", sent: sent.day, number: sent.number ?? null, toTry: sent.toTry === true, link: null }, trouble: "" }));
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

const [AT_MOST_EVERY, SOON, SELDOM] = [3_000, 5_000, 60_000];
const [A_WHILE, AN_HOUR] = [5 * 60_000, 60 * 60_000];

/**
 * Others can ask and answer at any moment, so it looks every few seconds while somebody has the page in front of them. But every look is one more request to
 * the hub. When nothing has happened here for a while it looks seldom, and after an hour not at all, until somebody moves something here or comes back.
 */
function whileInSight(look: AtThisLink["look"]): () => void {
  let [last, sign, timer, isOver, isStopped] = [0, Date.now(), 0, false, false]; // "sign" is when something happened here last
  const waits = () => {
    clearTimeout(timer);
    const quiet = Date.now() - sign;
    if (!isStopped && !isOver && document.visibilityState === "visible" && quiet < AN_HOUR) timer = window.setTimeout(looks, quiet < A_WHILE ? SOON : SELDOM);
  };
  const looks = async () => {
    clearTimeout(timer);
    last = Date.now();
    const its = await look();
    isOver = its === "over";
    if (its === "new") sign = Date.now();
    waits();
  };
  /** Somebody comes back to this window, or is online again. */
  const back = () => {
    if (document.visibilityState !== "visible") return clearTimeout(timer);
    sign = Date.now();
    if (Date.now() - last < AT_MOST_EVERY) waits();
    else void looks();
  };
  const moves = () => (Date.now() - sign < A_WHILE ? void (sign = Date.now()) : back());
  const all = [[document, "visibilitychange", back], [window, "focus", back], [window, "online", back], ...(["pointermove", "pointerdown", "wheel", "keydown"] as const).map((what) => [window, what, moves] as const)] as const;
  for (const [where, what, does] of all) where.addEventListener(what, does, { passive: true });
  void looks();
  return () => {
    isStopped = true;
    clearTimeout(timer);
    for (const [where, what, does] of all) where.removeEventListener(what, does);
  };
}
