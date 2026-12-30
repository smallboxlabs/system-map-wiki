// A map that somebody has sent. This page stands on the hub then, and its address is the link: it gets the locked map there, once, and opens it here,
// in the browser. The key stands behind the #, and no browser sends that part to anybody.

import { useEffect } from "react";
import { type Link, NO_KEY, openLink, readLink, type Sent, wasOpened } from "../links/index.ts";
import type { Beside } from "./beside.ts";
import type { Now, Wiki } from "./server.ts";
import { rememberNothing } from "./remembered.ts";
import { useThisPage } from "./this-page.ts";

// Some programs write the # as %23. A browser sends that along, and whoever copies the address again would spread it. So the page opens once more, as it should be
if (window.location.pathname.includes("%23")) window.location.replace(window.location.href.replace("%23", "#"));

const its = readLink(window.location.href);

/** Does this page stand on the hub, and has somebody sent this map? Then nobody can change it, and nothing here is remembered. */
export const IS_SENT: boolean = !("cannot" in its) || its.cannot === NO_KEY;
/** What every address on this page begins with. */
export const BEFORE = "cannot" in its ? "#" : `#${its.key}`;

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
  useEffect(() => void getIt().then(tell), []);
  const isOpen = now.all !== null;
  useEffect(() => {
    if (isOpen && !("cannot" in its)) return whenSeen(() => void wasOpened(its as Link));
  }, [isOpen]);
  return { ...now, askNow: async () => newest(), ways };
}

async function getIt(): Promise<Now> {
  const sent = "cannot" in its ? its : await openLink(its);
  return "cannot" in sent ? { all: null, trouble: sent.cannot } : readBeside(sent);
}

const PATIENCE = 30_000; // a large map takes four seconds on a computer, and a phone can be six times slower
const TOO_LONG = "This map takes too long to read, so the page has stopped. Ask whoever has sent it for a smaller one.";
const NOT_READABLE = "This map can't be read. Ask whoever has sent it.";
const HALF_THERE = "A part of this page didn't arrive. Look whether you are online, and load it again.";

/** What this map says. It is read beside the page, so nobody sits in front of a window that stands still when somebody has made it so that this never ends. */
export const readBeside = (sent: Sent): Promise<Now> =>
  new Promise((done) => {
    rememberNothing();
    const reader = new Worker(new URL("./beside.ts", import.meta.url));
    const end = (now: Now) => {
      clearTimeout(timer);
      reader.terminate();
      done(now);
    };
    const timer = setTimeout(() => end({ all: null, trouble: TOO_LONG }), PATIENCE);
    reader.addEventListener("message", ({ data }: MessageEvent<Beside>) => end({ all: { ...data, shared: false, you: "", sent: sent.day, toTry: sent.toTry === true }, trouble: "" }));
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
