// What comes in through the server's door, and what goes out. The page keeps nothing of it: it asks what stands there now, again and again.

import { useEffect, useRef } from "react";
import type { Question, Remark, SystemMap, Texts } from "../core/index.ts";
import type { Inside } from "../links/index.ts";
import type { ItsLink, SignIn, TheirComputer } from "./at-this-link.ts";
import type { Drawings, ItsFile, Opens } from "./beside.ts";
import { isOlder } from "./newest.ts";
import { rememberNothing } from "./remembered.ts";
import { IS_SENT, readBeside, useSent } from "./sent.ts";
import { useThisPage } from "./this-page.ts";

/**
 * The whole map, what is wrong with it, everything that people have asked, and whether others can open this wiki too. "you" is the name that the
 * team's login gives whoever sits here. It is empty when names are typed. "sent" is the day on which somebody has sent this map, "number" says which
 * version of it that was, "toTry" whether they have sent it to try, and not only to look at, and "drawings" are its pictures, and "inside" are the links in its boxes. With a project's own map, the
 * day is empty and nobody has counted, and there are no pictures: each is drawn when somebody looks at it. "texts" are the files of such a map, and of a
 * project's own the server has them. "link" is there only when somebody has opened a link to ask, and "file" when the map came in a file. "login" is the
 * server at which everybody has to sign in who gets a link to this map, and empty when there is none.
 */
export type Everything = { map: SystemMap; wrong: Remark[]; questions: Question[]; shared: boolean; you: string; /** A window opens on this computer, in which somebody can send the map. */ canShare: boolean; sent: string; number: number | null; toTry: boolean; drawings: Drawings | null; texts: Texts | null; inside: Inside; login: string; link: ItsLink | null; file: ItsFile | null };
/** What the server says. When somebody has opened a link or a file with it, on their own computer, it has only the texts, and the page reads them. */
type Said = Omit<Everything, "sent" | "number" | "toTry" | "drawings" | "texts" | "inside" | "login" | "link" | "file"> | { theirs: Opens };
/** What was said last, and why there is nothing newer. */
export type Now = {
  all: Everything | null; trouble: string;
  /** What opens this map asks for the login of a company first, or once more. */
  signIn?: SignIn | null;
  /** They have signed in there, and can say whether that counts on the computer that has opened this window, too. */
  computer?: TheirComputer | null;
  /** A newer page is given out here by now. What stands here stays as it was, until this page has made room for it. */
  isOlder?: boolean;
};
export type Wiki = Now & { /** Asks for it at once, and gives the newest. */ askNow: () => Promise<Everything | null>; ways: Ways };

const EVERY = 1000;
const SILENT = "System Map Wiki doesn't answer. What you see is the map as it was. Start it again in the project, with npx system-map-wiki, and this page goes on by itself.";
const SILENT_TO_ALL = "The wiki doesn't answer. What you see is the map as it was, and this page goes on by itself when it does. If your team has a login, open the wiki in another window and sign in again.";

/** What stands there now. A map that somebody has sent comes from elsewhere. */
export const useWiki: () => Wiki = IS_SENT ? useSent : useOurs;

function useOurs(): Wiki {
  const { now, newest, tell, ways } = useThisPage();
  const askNow = useRef(async () => {});

  useEffect(() => {
    const { ask, stop } = follow(tell);
    askNow.current = ask;
    return stop;
  }, []);
  return { ...now, askNow: () => askNow.current().then(newest), ways: now.all?.toTry || now.all?.file ? ways : toTheServer };
}

/** Asks once a second, as long as somebody can see the page. */
function follow(tell: (news: Partial<Now>) => void) {
  let tag = "";
  let timer = 0;
  let over = false;
  let shared = false;
  let isFirst = true;
  let last: Promise<void> = Promise.resolve();

  const once = async () => {
    if (over) return;
    const hasJustCome = isFirst;
    isFirst = false;
    try {
      const answer = await fetch("/api/map", { cache: "no-store", headers: tag ? { "If-None-Match": tag } : {}, signal: AbortSignal.timeout(20_000) });
      if (over) return;
      if (answer.status === 304) return tell({ trouble: "" });
      if (!hasJustCome && (await isOlder())) return tell({ trouble: "", isOlder: true }); // this page may not understand what a newer wiki says
      if (answer.status === 404) stop(); // there is no wiki behind this page, as on the hub. It says so once, and asking again would change nothing
      const said = await saidBy<Said>(answer, "map", "theirs");
      if ("cannot" in said) return tell({ trouble: said.cannot });
      if ("theirs" in said) {
        stop(); // it stays as it was sent
        rememberNothing();
        return tell(await readBeside(said.theirs));
      }
      shared = said.shared;
      tell({ all: { ...said, sent: "", number: null, toTry: false, drawings: null, texts: null, inside: {}, login: "", link: null, file: null }, trouble: "", isOlder: false });
      tag = answer.headers.get("etag") ?? "";
    } catch {
      if (!over) tell({ trouble: shared ? SILENT_TO_ALL : SILENT });
    }
  };
  // one after the other, so whoever has just saved something gets an answer that has it
  const ask = () => {
    clearTimeout(timer);
    return (last = last.then(once).then(() => {
      clearTimeout(timer);
      if (!over && document.visibilityState === "visible") timer = window.setTimeout(ask, EVERY);
    }));
  };
  const seen = () => {
    if (document.visibilityState === "visible") void ask();
  };
  document.addEventListener("visibilitychange", seen);
  void ask();
  const stop = () => {
    over = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", seen);
  };
  return { ask, stop };
}

/** What the wiki has said. Something else can answer in its place, such as a login that somebody has to go through again. That is no answer. */
async function saidBy<Said extends object>(answer: Response, ...has: string[]): Promise<Said | { cannot: string }> {
  const said = (await answer.json()) as Said | { cannot: string };
  if ([...has, "cannot"].some((name) => name in said)) return said;
  throw new Error("It isn't the wiki that has answered.");
}

/** The question as it stands there now, or why it couldn't be done. */
export type Sent = { question: Question } | { cannot: string };

async function send(method: "POST" | "DELETE", address: string, said?: object): Promise<Sent> {
  try {
    const answer = await fetch(address, said ? { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(said) } : { method });
    return await saidBy<{ question: Question }>(answer, "question");
  } catch {
    return { cannot: "System Map Wiki doesn't answer, so nothing is saved. Try it again when it runs." };
  }
}

/** What the map is called that this wiki keeps. Null at a hub, which keeps none of its own, and when nobody answers. */
export async function nameOfItsMap(): Promise<string | null> {
  try {
    const answer = await fetch("/api/map", { cache: "no-store", signal: AbortSignal.timeout(20_000) });
    return answer.ok ? ((await answer.json()) as Everything).map.name : null;
  } catch {
    return null;
  }
}

/** A whole map in one file, and what the file is called. Or why there is none: something on the map is wrong, or the wiki doesn't answer right now. */
export type OneFile = { name: string; text: string } | { cannot: string; isSilent?: true };
/** The one that the server makes. */
export async function fileFromTheServer(): Promise<OneFile> {
  try {
    return await saidBy<{ name: string; text: string }>(await fetch("/api/file", { cache: "no-store" }), "text");
  } catch {
    return { cannot: "System Map Wiki doesn't answer, so nothing is saved. Try it again when it runs.", isSilent: true };
  }
}

/** The address that opens the map inside a box, or why it opens nowhere. The server asks whoever has started it. */
export async function whatIsInside(box: string): Promise<{ to: string } | { cannot: string }> {
  try {
    return await saidBy<{ to: string }>(await fetch("/api/inside", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ box }) }), "to");
  } catch {
    return { cannot: "System Map Wiki doesn't answer. Try it again when it runs." };
  }
}

/** A window opens on this computer, for whoever sits there alone, in which they send the map. Or why none has opened. Nothing goes by this. "looks" is how they see it now, as an address says it. */
export async function openToShare(looks: string): Promise<{ isOpen: true } | { cannot: string }> {
  try {
    return await saidBy<{ isOpen: true }>(await fetch("/api/share", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ looks }) }), "isOpen");
  } catch {
    return { cannot: "System Map Wiki doesn't answer, so nothing was sent. Try it again when it runs." };
  }
}

/** Without a name, when it comes from the team's login: the page doesn't have to say it. */
export type Words = { who?: string; words: string };
/** Everything that somebody can do here with a question. */
export type Ways = {
  ask: (said: Words & { at: string }) => Promise<Sent>;
  answer: (question: string, said: Words) => Promise<Sent>;
  /** It goes only when nobody has added anything to these answers. */
  remove: (question: Question) => Promise<Sent>;
};
const toTheServer: Ways = {
  ask: (said) => send("POST", "/api/questions", said),
  answer: (question, said) => send("POST", `/api/questions/${question}/answers`, said),
  remove: ({ id, answers }) => send("DELETE", `/api/questions/${id}?answers=${answers.length}`),
};
