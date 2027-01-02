// A map that stands in one file of plain text, such as one that an AI has just written in a chat. It opens here, in the browser, and nobody hears of it. What people
// ask on it stays in this window, until they take the whole map along again.

import { useEffect } from "react";
import { fileOf, filledIn, fromOneFile, type Question, textOf } from "../core/index.ts";
import { asSent, TOO_LARGE } from "../links/index.ts";
import type { Opens } from "./beside.ts";
import { keepOpened, type Opened, openedHere, rememberOnlyHere } from "./remembered.ts";
import { readBeside } from "./sent.ts";
import type { Wiki } from "./server.ts";
import { useThisPage } from "./this-page.ts";
import { today } from "./today.ts";

/** Such a file opens at an address of its own, in every wiki and at the hub. */
export const OPENS_A_FILE: boolean = window.location.pathname === "/open";
if (OPENS_A_FILE) rememberOnlyHere();
/** What every address on its map begins with. Without that, this is the place where somebody opens one. So the browser's Back leads there, and Forward to the map again. */
export const ON_THE_MAP = "#map";

let opened = OPENS_A_FILE ? openedHere() : null; // a phone throws a page away when somebody goes to another app, and opens it anew when they come back
export const whatIsOpen = (): Opened | null => opened;
export function keepOpen(its: Opened): void {
  opened = its;
  keepOpened(its);
}
/** Has somebody asked something there that stands nowhere else yet? */
export const waitsToGoAlong = (): boolean => opened?.questions !== undefined && !opened.isTaken;
export const hasGoneAlong = (): void => void (opened?.questions && keepOpen({ ...opened, isTaken: true }));

/** The map in such a text, or why there is none. */
export function readFile(text: string): Opens | { cannot: string } {
  const its = fromOneFile(text);
  if ("cannot" in its) return its;
  const sent = asSent(filledIn(its, today()));
  return sent ? { ...sent, isFile: true, ...(its.cutIn && { cutIn: its.cutIn }) } : { cannot: TOO_LARGE };
}

const MOST_BYTES = 60_000_000; // no map is that large, and somebody can choose a film
/** What stands in a file that somebody has chosen or dropped here. */
export async function wordsIn(its: File): Promise<string | { cannot: string }> {
  if (its.size > MOST_BYTES) return { cannot: TOO_LARGE };
  return its.text().catch(() => ({ cannot: "This can't be read here." })); // it can be a folder
}

/** The questions, each as the file that it is in a project. */
export const inFiles = (questions: readonly Question[]) => Object.fromEntries(questions.map((q) => [fileOf(q), textOf(q)]));

export function useFile({ text, questions }: Opened): Wiki {
  const { now, newest, tell, ways } = useThisPage((asked, { file }) => keepOpen({ text, questions: { ...file?.unread, ...inFiles(asked) } }));
  useEffect(() => {
    const its = readFile(text);
    if ("cannot" in its) return tell({ trouble: its.cannot }); // nobody comes here with such a text
    let isGone = false;
    void readBeside({ ...its, questions: questions ?? its.questions }).then((news) => isGone || tell(news));
    return () => void (isGone = true);
  }, []);
  return { ...now, askNow: () => Promise.resolve(newest()), ways };
}
