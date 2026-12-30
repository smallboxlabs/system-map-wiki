// A map that somebody has sent. This page stands on the hub then, and its address is the link: it gets the locked map there, once, and opens it here,
// in the browser. The key stands behind the #, and no browser sends that part to anybody.

import { useEffect, useState } from "react";
import { readSent } from "../core/index.ts";
import { type Link, NO_KEY, openLink, readLink, wasOpened } from "../links/index.ts";
import type { Everything } from "./server.ts";

// Some programs write the # as %23. A browser sends that along, and whoever copies the address again would spread it. So the page opens once more, as it should be
if (window.location.pathname.includes("%23")) window.location.replace(window.location.href.replace("%23", "#"));

const its = readLink(window.location.href);

/** Has somebody sent this map? Then nobody can change it, and nothing here is remembered. */
export const IS_SENT: boolean = !("cannot" in its) || its.cannot === NO_KEY;
/** What every address on this page begins with. */
export const BEFORE = "cannot" in its ? "#" : `#${its.key}`;

export function useSent(): { all: Everything | null; trouble: string; askNow: () => Promise<Everything | null> } {
  const [now, setNow] = useState<{ all: Everything | null; trouble: string }>({ all: null, trouble: "" });
  useEffect(() => void getIt().then(setNow), []);
  const isOpen = now.all !== null;
  useEffect(() => {
    if (isOpen && !("cannot" in its)) return whenSeen(() => void wasOpened(its as Link));
  }, [isOpen]);
  return { ...now, askNow: async () => now.all };
}

const NOT_READABLE = "This map can't be read. Ask whoever has sent it.";

async function getIt() {
  const sent = "cannot" in its ? its : await openLink(its);
  if ("cannot" in sent) return { all: null, trouble: sent.cannot };
  try {
    return { all: { ...readSent(sent), wrong: [], shared: false, you: "", sent: sent.day }, trouble: "" };
  } catch {
    return { all: null, trouble: NOT_READABLE }; // somebody has made it so that nobody can read it, and nobody waits for it
  }
}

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
