// A map that somebody has sent. This page stands on the hub then, and its address is the link: it gets the locked map there, once, and opens it here,
// in the browser. The key stands behind the #, and no browser sends that part to anybody.

import { useEffect, useState } from "react";
import { HALF, type Link, linkTo, NO_KEY, openLink, readLink, type Sent, wasOpened } from "../links/index.ts";
import { atThisLink } from "./at-this-link.ts";
import type { Beside } from "./beside.ts";
import { keepProof, proofHere, rememberNothing } from "./remembered.ts";
import type { Now, Wiki } from "./server.ts";
import { useThisPage } from "./this-page.ts";

// Some programs write the # as %23. A browser sends that along, and whoever copies the address again would spread it. So the page opens once more, as it should be
if (window.location.pathname.includes("%23")) window.location.replace(window.location.href.replace("%23", "#"));

const inTheAddress = readLink(window.location.href);
const link = "cannot" in inTheAddress ? null : inThisWindow(inTheAddress);

/** Does this page stand on the hub, and has somebody sent this map? Then nobody can change it. */
export const IS_SENT: boolean = link !== null || ("cannot" in inTheAddress && [NO_KEY, HALF].includes(inTheAddress.cannot));
/** What every address on this page begins with. */
export const BEFORE = link ? new URL(linkTo(link)).hash : "#";
if (IS_SENT && !link?.asks) rememberNothing();

/** Whoever opens a map of their own comes with the proof to delete. It goes out of the address at once, so nobody passes it on with that, and only this window remembers it. */
function inThisWindow(its: Link): Link {
  if (!its.asks) return its;
  const deletes = its.deletes ?? proofHere(its);
  if (its.deletes) {
    keepProof(its, its.deletes);
    window.history.replaceState(window.history.state, "", window.location.href.replace(`~${its.deletes}`, ""));
  }
  return { ...its, ...(deletes && { deletes }) };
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
  const [there] = useState(() => (link?.asks ? atThisLink(link, getIt, tell) : null)); // with a link to read, nothing comes after the map
  useEffect(() => {
    if (!there) return void getIt().then(tell);
    void there.look();
    return whenBack(() => void there.look());
  }, []);
  const [isOpen, its] = [now.all !== null, now.all?.link];
  useEffect(() => {
    if (isOpen && link) return whenSeen(() => void wasOpened(link));
  }, [isOpen]);
  useEffect(() => {
    if (its?.is === "open") return whenSeen(() => there!.saw(its.last));
  }, [its?.is, its?.last]);
  return { ...now, askNow: async () => (await there?.look(), newest()), ways: there?.ways ?? ways };
}

async function getIt(): Promise<Now> {
  const sent = "cannot" in inTheAddress ? inTheAddress : await openLink(inTheAddress);
  return "cannot" in sent ? { all: null, trouble: sent.cannot } : readBeside(sent);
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
    reader.addEventListener("message", ({ data }: MessageEvent<Beside>) => end({ all: { ...data, shared: false, you: "", sent: sent.day, toTry: sent.toTry === true, link: null }, trouble: "" }));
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

const AT_MOST_EVERY = 3_000;

/** Somebody comes back to this window, or is online again. It looks only then, because every look is one more request to the hub. */
function whenBack(look: () => void): () => void {
  let last = Date.now();
  const back = () => {
    if (document.visibilityState !== "visible" || Date.now() - last < AT_MOST_EVERY) return;
    last = Date.now();
    look();
  };
  const all = [[document, "visibilitychange"], [window, "focus"], [window, "online"]] as const;
  for (const [where, what] of all) where.addEventListener(what, back);
  return () => {
    for (const [where, what] of all) where.removeEventListener(what, back);
  };
}
