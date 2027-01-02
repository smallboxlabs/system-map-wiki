// What stands at the link with which this page was opened: the map, and for whoever may ask there, what people ask and answer. It stands in the hub, locked,
// and others can add something at any moment. So everything here happens one after the other, and what is older never comes after what is newer.

import { atALink, type Deed, NEWER, type Question, stepsFor } from "../core/index.ts";
import { AsksForLogin, atTheLink, type Link, newKey, openLink, type Piece, type Sent as SentMap, signIn, wasOpened, wayToSignIn } from "../links/index.ts";
import type { No } from "./asking.tsx";
import { isDue, isOlder } from "./newest.ts";
import { backHere, forgetBack, KEEPS_NOTHING, keepOnTheWay, keepSeen, keepSignedIn, ownKeyHere, rememberNothing, seenHere, signedInHere, takeAnswer } from "./remembered.ts";
import type { Everything, Now, Sent, Ways } from "./server.ts";
import { today } from "./today.ts";

/** What the page knows of a link with which somebody can ask. */
export type ItsLink = {
  /** Where the map stands in the hub. What this browser remembers about it stands under that. */
  address: string;
  /** Have they opened it from their own list? Then they stand on the list of the map, and this window is good for a week. */
  isOnTheList: boolean;
  /** Is the map theirs? */
  isTheirs: boolean;
  /** Can they delete whatever was asked? Everybody else can only take back what they have asked in this browser. */
  canDelete: boolean;
  /** "silent": the hub hasn't said yet what stands there. "shut": nobody gets in there any more with what has opened this page. What was here stays as it was. */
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
  /** Asks what stands there now, and tells the page. "over": nothing comes after that, such as with a link only to read, until somebody comes back after an hour. */
  look: () => Promise<"new" | "same" | "over">;
  /** Somebody has the map on their screen. */
  wasOpened: () => void;
  /** And everything that was said there up to this number. */
  saw: (nth: number) => void;
  ways: Ways;
};

/** The map asks for the login of a company, and nobody has signed in there with what this page has, or not in the last twelve hours. "at" is the server where they do that, and "goes" leads there. */
export type SignIn = { at: string; goes: (how: { withAnother: boolean }) => Promise<object | No> };
/**
 * The app on a computer has opened this window for somebody on the list, and waits there. "of" is the name of whoever that is, and "until" the moment up to
 * which it waits. Whoever stands on a list can send others such a window, too. So only the one who has signed in here can say whether that computer is theirs: "yes" leads
 * there, and back to the map.
 */
export type TheirComputer = { of: string; until: number; yes: () => void; no: () => void };

/** Why nobody can ask here any more. */
export const whyShut = ({ isOnTheList }: Pick<ItsLink, "isOnTheList">): string =>
  isOnTheList
    ? "In this window you can't ask or delete any more. It was good for a week, or until something changed about your place at this map. Open it from your own list again, and you can."
    : "This link has ended, so nobody can ask here with it any more. What you see is how it was until then. Whoever has sent the map can give you a new link.";

const NOT_THERE = "What people have asked at this map can't be shown right now.";
const PERHAPS_OLD = "Somebody may have asked or answered something here that you don't see yet.";

const SIGN_IN_FIRST = "This map asks you to sign in first. Do that above the map, and then send this.";
const WINDOW_IS_OVER = "In this window the map doesn't open any more. It was good for a week, or until something changed about your place at this map. Open it from your own list again.";

const whyIn = (e: unknown) => (e instanceof AsksForLogin ? SIGN_IN_FIRST : e instanceof Error ? e.message : String(e));
/** The names of the questions that stand there. The hub counts them in the same way. */
const questionsIn = (pieces: readonly Piece[]) => pieces.map(({ at }) => at).filter((at) => !at.includes("/"));

/** "readBeside" reads a map as it was sent, beside the page. */
export function atThisLink(link: Link, readBeside: (sent: SentMap) => Promise<Now>, tell: (news: Partial<Now>) => void): AtThisLink {
  const { address } = link;
  const isOnTheList = link.window !== undefined;
  let canDelete = false; // every question there, and not only what was asked in this browser
  const inTurn = oneAfterTheOther();
  let opens = link; // what gets the map
  let there = atTheLink(link, ownKeyHere, () => canDelete);
  let asksAt: string | null = null; // where somebody has to sign in first
  let notTaken = ""; // why the hub hasn't taken their sign-in. This page looks every few seconds, and they can read that until they try it once more
  let forAll: string | null = null; // with this their sign-in counts on their computers, too
  let sent: Everything | null = null; // the map, with the questions that came along
  let isOld = false; // another version stands there by now, or may
  let newest = 0; // the number of the version that stood there when somebody asked last
  let [canAsk, isTheirs, me] = [false, false, ""]; // "me" is the name of whoever stands on the list, and the owner has none there
  let pieces: readonly Piece[] = [];
  let is: ItsLink["is"] = "silent";
  let upTo: number | null = null; // somebody has seen it up to this number, before they opened this page
  let before: ItsLink["before"] = null;
  let lost: { deed: string; made: Question } | null = null; // somebody has said this, and the line broke. So nobody knows whether it got there
  const now = () => atALink(sent!, pieces);
  /** Did it get there? A question that was to go is gone then. */
  const isDone = (deed: Deed, { id, answers }: Question) => ("delete" in deed ? !now().questions.some((q) => q.id === id) : stands({ id, answers }, now().questions));

  let told = ""; // what the page knows already
  const login = (): SignIn | null => (asksAt === null ? null : { at: asksAt, goes });
  const computer = (): TheirComputer | null => {
    const waits = backHere(address);
    if (!waits || !forAll || asksAt !== null) return null;
    const said = () => (forgetBack(address), tell({ computer: null }));
    return { of: me, until: waits.until, yes: () => (said(), window.location.assign(`${waits.to}?${forAll}`)), no: said };
  };
  const show = (trouble: string) => {
    if (!canAsk) return tell({ all: sent, trouble, signIn: null, computer: computer() });
    const stands = JSON.stringify([sent!.number, me, canDelete, is, trouble, asksAt, pieces]);
    if (stands === told) return; // it looks every few seconds, and when nothing is new, nothing on the page moves
    told = stands;
    const { questions, along, unread } = now();
    if (upTo !== null) before ??= atALink(sent!, pieces.filter(({ nth }) => nth <= upTo!)).questions;
    const its: ItsLink = {
      address, isOnTheList, isTheirs, canDelete, is, open: questionsIn(pieces).length, along, before,
      unread: unread.questions.reduce((n, q) => n + 1 + q.answers, unread.answers),
      last: Math.max(0, ...pieces.map(({ nth }) => nth).filter(Number.isFinite)),
    };
    tell({ all: { ...sent!, questions, link: its, you: me, toTry: false }, trouble, signIn: login(), computer: computer() }); // whoever has a link to ask doesn't only try it: others get what they write
  };

  /** They leave this page for the login, and come back to where they are now. */
  async function goes({ withAnother }: { withAnother: boolean }): Promise<object | No> {
    const browser = newKey();
    try {
      const way = await wayToSignIn({ ...opens, browser }, { withAnother });
      if (way && !keepOnTheWay({ to: window.location.href, asked: { its: way.keeps, address, browser } })) return { cannot: KEEPS_NOTHING };
      if (way) window.location.assign(way.to);
      else window.location.reload(); // by now it asks for no login, or nothing opens here any more
      return {};
    } catch (e) {
      return { cannot: whyIn(e) };
    }
  }
  /** They are back, and the hub gets what the login has said. What this says is why it didn't take it. */
  async function comesBack(): Promise<string> {
    const said = takeAnswer(address);
    if (!said) return "";
    try {
      keepSignedIn(opens, { browser: said.browser, forAll: await signIn({ ...opens, browser: said.browser }, said.token) });
      return "";
    } catch (e) {
      return whyIn(e);
    }
  }
  /** In another window of this browser somebody can have signed in since. */
  function asThisBrowser() {
    const its = signedInHere(opens);
    const browser = its?.browser;
    forAll = its?.forAll ?? null;
    if (browser === opens.browser) return;
    opens = { ...opens, browser };
    there = atTheLink(opens, ownKeyHere, () => canDelete);
  }

  /** Gets the map as it stands there now, or says why not. Then the older one stays, and the next look tries it once more. "meanwhile" begins as soon as it is clear that somebody can ask here. */
  async function getMap(meanwhile: () => Promise<void> = async () => {}): Promise<string> {
    notTaken ||= await comesBack();
    asThisBrowser();
    const opened = await openLink(opens);
    asksAt = ("cannot" in opened && !opened.isOver && opened.signIn) || null;
    if ("cannot" in opened) return asksAt ? notTaken : opened.signIn ? WINDOW_IS_OVER : opened.cannot;
    if (opened.isOver) {
      const { window: _, ...usual } = link;
      [opens, is] = [usual, "shut"];
    }
    canAsk = opened.canAsk || is === "shut";
    canDelete = opened.canDelete;
    me = opened.name ?? me;
    isTheirs ||= isOnTheList && !opened.isOver && !opened.name;
    if (!canAsk) rememberNothing();
    const [its] = await Promise.all([readBeside(opened.sent), is !== "shut" && canAsk && meanwhile()]);
    if (its.all) [sent, isOld] = [{ ...its.all, login: opened.login ?? "" }, false];
    return its.trouble;
  }

  /** Why the hub doesn't say what stands there, or nothing. */
  async function read(): Promise<string> {
    try {
      const its = await there.read();
      if (its) [pieces, newest] = [its.pieces, its.number];
      if (its) upTo ??= isOnTheList ? (its.seen ?? 0) : (seenHere(address) ?? Infinity); // whoever comes for the first time hasn't missed anything
      is = its ? "open" : "shut";
      asksAt = null;
      return "";
    } catch (e) {
      if (e instanceof AsksForLogin) asksAt = e.signIn;
      return whyIn(e);
    }
  }

  async function look(): Promise<string> {
    if (sent && (!canAsk || is === "shut")) return ""; // nothing comes after that
    const had = questionsIn(pieces);
    let [why, whyNoMap] = ["", ""];
    if (sent) asThisBrowser();
    const ask = async () => void (why = await read());
    if (sent) await ask();
    else whyNoMap = await getMap(ask);
    if (!sent) {
      tell({ all: null, trouble: whyNoMap, signIn: login() });
      return whyNoMap;
    }
    isOld ||= newest > (sent.number ?? 0) || had.some((name) => !questionsIn(pieces).includes(name)); // a question goes when the map has its answer
    if (isOld && (await isOlder())) tell({ isOlder: true }); // what reads a map lies beside this page, and is gone with it
    else if (isOld) await getMap();
    show(asksAt ? "" : why && `${is === "silent" ? NOT_THERE : PERHAPS_OLD} ${why}`);
    return why;
  }

  const does = (deed: Deed): Promise<Sent> =>
    inTurn(async () => {
      const why = lost ? await look() : "";
      if (why) return { cannot: why };
      const same = JSON.stringify(deed);
      if (lost?.deed === same && isDone(deed, lost.made)) return found();
      const made = stepsFor(sent!.map, now(), deed, { day: today(), moment: Date.now().toString(36), me, ...(sent!.number && { version: sent!.number }) });
      if ("cannot" in made) return { cannot: made.cannot };
      const question = made.question!; // on this page nobody can do anything with one that can't be read
      try {
        const its = await there.do(made.steps, pieces);
        if (!its) {
          await look();
          return { cannot: NEWER };
        }
        [pieces, lost] = [its, null];
        show("");
        return { question };
      } catch (e) {
        lost = { deed: same, made: question };
        if (!(await look()) && isDone(deed, question)) return found();
        return { cannot: is === "shut" ? whyShut({ isOnTheList }) : whyIn(e) };
      }
    });
  const found = (): Sent => {
    const question = lost!.made;
    lost = null;
    return { question };
  };

  return {
    look: () =>
      inTurn(async () => {
        const before = told;
        if (sent && (canAsk || !sent.toTry) && isDue()) { // what somebody has asked at a map that is there to try stands only on this page
          if (await isOlder()) return tell({ isOlder: true }), "same";
          if (!canAsk) await getMap().then(() => show(""));
        }
        await look();
        if (!sent && asksAt) return "same"; // in another window of this browser they can sign in meanwhile
        if (!sent || !canAsk || is === "shut") return "over";
        return told === before ? "same" : "new";
      }),
    wasOpened: () => void wasOpened(opens),
    saw: (nth) => {
      if (!isOnTheList) keepSeen(address, nth);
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
