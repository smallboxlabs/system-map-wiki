// What people ask at the link with which this page was opened, and what they answer there. It stands in the hub, locked, and everybody who has the link can
// add something at any moment. So everything here happens one after the other, and what is older never comes after what is newer.

import { atALink, type Deed, NEWER, type Question, stepsFor } from "../core/index.ts";
import { atTheLink, type Link, type Piece } from "../links/index.ts";
import { keepSeen, ownKeyHere, seenHere } from "./remembered.ts";
import type { Everything, Now, Sent, Ways } from "./server.ts";
import { today } from "./this-page.ts";

/** What the page knows of the link to ask that somebody has opened. */
export type ItsLink = {
  /** Where the map stands in the hub. What this browser remembers about it stands under that. */
  address: string;
  /** Have they sent the map themselves? Then they can delete whatever was asked. Everybody else can only take back what they have asked in this browser. */
  isTheirs: boolean;
  /** "silent": the hub hasn't said yet what stands there. "shut": whoever has sent the map has thrown away this link to ask. */
  is: "open" | "shut" | "silent";
  /** So many questions stand there. Those that came along with the map aren't among them. */
  open: number;
  /** The questions that came along, by their ids. */
  along: ReadonlySet<string>;
  /** So many questions and answers there can't be read. */
  unread: number;
  /** The number of the last thing that somebody has said there. */
  last: number;
  /** The questions as they were when somebody looked last. Null, as long as nobody knows that. */
  before: readonly Question[] | null;
};

export type AtThisLink = {
  /** Asks what stands there now, and tells the page. */
  look: () => Promise<void>;
  /** Somebody has had everything on their screen that was said up to this number. */
  saw: (nth: number) => void;
  ways: Ways;
};

/** Why nobody can ask with a link that was thrown away. */
export const whyShut = ({ isTheirs }: Pick<ItsLink, "isTheirs">): string =>
  isTheirs ? "With this link nobody can ask any more, because you have thrown it away. Open the map from your list again, and you can ask here." : "Nobody can ask here any more with this link. Whoever has sent it can give you a new one.";

const NOT_THERE = "What people have asked with this link can't be shown right now.";
const PERHAPS_OLD = "Somebody may have asked or answered something here that you don't see yet.";

const whyIn = (e: unknown) => (e instanceof Error ? e.message : String(e));
/** The names of the questions that stand there. The hub counts them in the same way. */
const questionsIn = (pieces: readonly Piece[]) => pieces.map(({ at }) => at).filter((at) => !at.includes("/"));

/** "getMap" gets the map as it stands in the hub now. */
export function atThisLink(link: Link, getMap: () => Promise<Now>, tell: (news: Partial<Now>) => void): AtThisLink {
  const there = atTheLink(link, ownKeyHere);
  const isTheirs = link.deletes !== undefined;
  const inTurn = oneAfterTheOther();
  let sent: Everything | null = null; // the map, with the questions that came along
  let isOld = true; // it has to be got, or got again
  let pieces: readonly Piece[] = [];
  let is: ItsLink["is"] = "silent";
  let upTo: number | null = null; // somebody has seen it up to this number, before they opened this page
  let before: ItsLink["before"] = null;
  let lost: { deed: string; made: Question } | null = null; // somebody has said this, and the line broke. So nobody knows whether it got there
  const now = () => atALink(sent!.questions, pieces);
  /** Did it get there? A question that was to go is gone then. */
  const isDone = (deed: Deed, { id, answers }: Question) => ("delete" in deed ? !now().questions.some((q) => q.id === id) : stands({ id, answers }, now().questions));

  const show = (trouble: string) => {
    const { questions, along, unread } = now();
    if (upTo !== null) before ??= atALink(sent!.questions, pieces.filter(({ nth }) => nth <= upTo!)).questions;
    const its: ItsLink = {
      address: link.address, isTheirs, is, open: questionsIn(pieces).length, along, before,
      unread: unread.questions.reduce((n, q) => n + 1 + q.answers, unread.answers),
      last: Math.max(0, ...pieces.map(({ nth }) => nth).filter(Number.isFinite)),
    };
    tell({ all: { ...sent!, questions, link: its, toTry: false }, trouble }); // whoever has a link to ask doesn't only try it: everybody else gets what they write
  };

  /** When it can't be got again, the older one stays, and the next look tries it once more. */
  async function getIfOld(): Promise<Now | null> {
    if (!isOld) return null;
    const got = await getMap();
    if (got.all) [sent, isOld] = [got.all, false];
    return got;
  }

  /** Why the hub doesn't say what stands there, or nothing. */
  async function read(): Promise<string> {
    try {
      const its = await there.read();
      [pieces, is] = [its?.pieces ?? [], its ? "open" : "shut"];
      if (its) upTo ??= isTheirs ? (its.seen ?? 0) : (seenHere(link) ?? Infinity); // whoever comes for the first time hasn't missed anything
      return "";
    } catch (e) {
      return whyIn(e);
    }
  }

  async function look(): Promise<string> {
    const had = questionsIn(pieces);
    const [got, why] = await Promise.all([getIfOld(), read()]);
    if (is === "open" && had.some((name) => !questionsIn(pieces).includes(name))) await getAnew();
    if (sent) show(why && `${is === "silent" ? NOT_THERE : PERHAPS_OLD} ${why}`);
    else tell(got!);
    return why;
  }
  /** A question goes when the map has its answer. So the map comes anew then. */
  async function getAnew(): Promise<void> {
    isOld = true;
    await getIfOld();
  }

  const does = (deed: Deed): Promise<Sent> =>
    inTurn(async () => {
      const why = lost ? await look() : "";
      if (why) return { cannot: why };
      const same = JSON.stringify(deed);
      if (lost?.deed === same && isDone(deed, lost.made)) return found();
      const made = stepsFor(sent!.map, now(), deed, { day: today(), moment: Date.now().toString(36) });
      if ("cannot" in made) return { cannot: made.cannot };
      const question = made.question!; // on this page nobody can do anything with one that can't be read
      try {
        const its = await there.do(made.steps, pieces);
        if (!its) {
          await look();
          return { cannot: NEWER };
        }
        [pieces, lost] = [its, null];
        if ("delete" in deed && isTheirs) await getAnew();
        show("");
        return { question };
      } catch (e) {
        lost = { deed: same, made: question };
        if (!(await look()) && isDone(deed, question)) return found();
        return { cannot: is === "shut" ? whyShut({ isTheirs }) : whyIn(e) };
      }
    });
  const found = (): Sent => {
    const question = lost!.made;
    lost = null;
    return { question };
  };

  return {
    look: () => inTurn(async () => void (await look())),
    saw: (nth) => {
      if (!isTheirs) keepSeen(link, nth);
      else if (nth > (upTo ?? 0)) void there.saw(nth);
    },
    ways: {
      ask: ({ at, who = "", words }) => does({ at, who, words }),
      answer: (question, { who = "", words }) => does({ to: question, who, words }),
      remove: ({ id, answers }) => does({ delete: id, answers: answers.length }),
    },
  };
}

/** Does this question stand there, or its last answer, when it has one? Somebody can have said the same before, so only what came after that counts. */
function stands({ id, answers }: Pick<Question, "id" | "answers">, there: readonly Question[]): boolean {
  const its = there.find((q) => q.id === id);
  const mine = answers.at(-1);
  return its !== undefined && (!mine || its.answers.slice(answers.length - 1).some((a) => a.who === mine.who && a.words === mine.words));
}

function oneAfterTheOther() {
  let last: Promise<unknown> = Promise.resolve();
  return <T>(what: () => Promise<T>): Promise<T> => {
    const its = last.then(what);
    last = its.catch(() => {});
    return its;
  };
}
