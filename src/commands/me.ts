// What belongs to somebody, and to no map: their spare key, the browsers that they have connected, and what they do when they have lost a computer. No terminal
// shows any of it, and none asks for the spare key, because an AI can read what stands there. So it happens in a window of their browser that this command
// opens for them.

import { dayInWords } from "../core/index.ts";
import { keyFileIn, rememberedIn } from "../files/index.ts";
import { aMeeting, changedKey, type Comes, fromPaper, getReady, goOn, type Hub, HUB, isReplaced, type KeysHere, keysIn, linkToConnect, type Meeting, type Moved, newestFrom, newKey, newSpare, nextFrom, nobodyWaits, onPaper, type OwnKey, ownList, readKey, replacedOn, SHORT, signerOf, textOfKey, whatIsMine, whoHasCome } from "../links/index.ts";
import { type AtOneMap, type Deeds, type HowItWent, leadOnce, openForOne, type You } from "../server/index.ts";
import type { Around } from "./around.ts";

const AT_THE_SAME_TIME = "Another command has changed your key on this computer in the same moment. Try it once more.";
const NOTHING_WITH_IT = "Nothing was ever sent with this spare key, and nobody has said yes to an invitation with it. So there is nothing to let this computer into.";

/** What somebody reads when they have just got a key of their own. */
export const WRITE_IT_DOWN = "Write down your spare key, so you never lose that. With it you get in again on another computer, and lock out this one when it is lost: npx system-map-wiki me";

/** Opens the window, and is done when somebody closes it. "typed" is the hub in which their maps stand: a computer without a key can't know that by itself. */
export async function me(around: Around, typed?: string): Promise<boolean> {
  const { its } = await here(around);
  const hub = typed === undefined ? { address: HUB } : hubIn(typed);
  if (its && typed !== undefined && its.hub.address !== hub.address) throw new Error(`The key on this computer is for ${its.hub.address}. Another hub needs a key of its own.`);
  const code = aCode();
  try {
    return await inAWindow(around, deedsOf(around, hub, code), "There you connect your phone, see your spare key, and lock out a computer that you have lost.");
  } finally {
    await code.end();
  }
}

/**
 * Something that needs the spare key once. While it still lies on this computer nobody has to type it. Otherwise a window asks for it, and "doIt" gets it when
 * it is the right one. Null: they have closed the window, or there is none.
 */
export async function withTheSpareKey(around: Around, only: NonNullable<You["only"]>, doIt: (spare: string) => Promise<void>): Promise<true | null> {
  const { its } = await here(around);
  if (its?.spare) return doIt(await read(its.spare, its)).then(() => true);
  let isDone = false;
  const deeds: Deeds = {
    look: async () => ({ is: "paper", waits: [], only }) satisfies You,
    only: async ({ spare }) => (await doIt(await read(spare, its)), (isDone = true), { isOver: true }),
  };
  await inAWindow(around, deeds, "It asks for your spare key, and this command goes on when you have typed it there.");
  return isDone || null;
}

async function inAWindow({ browse, say, complain, window: waits }: Around, deeds: Deeds, what: string): Promise<boolean> {
  const window = await openForOne(deeds, waits);
  const { address, came, close } = await leadOnce(window.address); // the key of the window stands behind no command
  await (browse?.(address) ?? Promise.reject(new Error("no browser"))).catch(close);
  if (!(await came)) {
    window.close();
    complain("This needs a browser on this computer, and none came. A terminal is no place for a spare key.");
    return false;
  }
  say(`A window for you alone is open in your browser. ${what} Close it when you are done, and this command ends.`);
  await window.over;
  return true;
}

/* ---------- what lies on this computer ---------- */

async function here({ home }: Pick<Around, "home">): Promise<{ text: string | null; its: OwnKey | null }> {
  const file = keyFileIn(home);
  const text = await file.read();
  const its = text === null ? null : readKey(text);
  if (its && "cannot" in its) throw new Error(`${file.place}: ${its.cannot}`);
  return { text, its };
}

function hubIn(typed: string): Hub {
  const its = readKey(textOfKey(newKey(), typed));
  if ("cannot" in its) throw new Error(its.cannot);
  return its.hub;
}

/** All of it or nothing, and never over something that another command has written there in the meantime. */
async function keep({ home }: Around, before: string | null, text: string): Promise<string> {
  const file = keyFileIn(home);
  if (before === null ? (await file.make(text)) !== text : !(await file.replace(before, text))) throw new Error(AT_THE_SAME_TIME);
  return text;
}

/** The spare key as they have typed it, when it can be the one that belongs here. */
async function read(typed: unknown, its: Pick<OwnKey, "signer"> | null): Promise<string> {
  const spare = await fromPaper(typeof typed === "string" ? typed : "");
  if (typeof spare !== "string") throw new Error(spare.cannot);
  if (its?.signer && its.signer !== (await signerOf(spare))) throw new Error("This is a spare key, and not the one that belongs here.");
  return spare;
}

/* ---------- a phone, or another browser ---------- */

const GOOD_FOR = 10 * 60_000;
const TRIES = 3;
const NO_BROWSER = "Something else has come in the place of your browser, so this code isn't good any more. Make a new one, and let nobody see it.";

/** With a code somebody connects one browser: it opens the link, shows a number, and they type that here. There is one at a time, and only as long as this window is open. */
function aCode() {
  let its: (Meeting & { hub: Hub; until: number; tries: number; came: Comes | null }) | null = null;
  /** Nobody meets there any more. When the hub doesn't hear that, whoever comes there later waits for nobody. */
  const end = async () => {
    const before = its;
    its = null;
    if (before) await nobodyWaits(before.hub, before.open).catch(() => {});
  };
  const over = async (why?: string) => (await end(), { is: "over" as const, ...(why && { why }) });
  return {
    end,
    async make(hub: Hub): Promise<{ link: string }> {
      await end();
      its = { ...(await aMeeting()), hub, until: Date.now() + GOOD_FOR, tries: TRIES, came: null };
      return { link: linkToConnect(hub.address, its.open) };
    },
    /** Has a browser come? The number that it shows stays here, so they really have to look at it. */
    async look(): Promise<{ is: "over"; why?: string } | { is: "nobody" } | { is: "here"; name: string }> {
      const now = its;
      if (!now || Date.now() > now.until) return over();
      const came = now.came ?? (await whoHasCome(now.hub, now));
      if (came === "no browser") return over(NO_BROWSER);
      now.came = came;
      return came ? { is: "here", name: came.name } : { is: "nobody" };
    },
    /** Whoever guesses has three tries. */
    async isIt(typed: unknown): Promise<{ is: "over"; why?: string } | { is: "wrong" } | { is: "right"; came: Comes }> {
      if (!its?.came || Date.now() > its.until) return over();
      if (String(typed).replace(/\D/g, "") === its.came.number) return { is: "right", came: its.came };
      return --its.tries > 0 ? { is: "wrong" } : over("That was three times another number, so this code isn't good any more.");
    },
  };
}

/* ---------- what the window can do ---------- */

function deedsOf(around: Around, theirs: Hub, code: ReturnType<typeof aCode>): Deeds {
  const { home, today } = around;
  const memory = rememberedIn(home);
  const hubOf = (its: OwnKey | null): Hub => its?.hub ?? theirs;
  /** Where it is ours, nobody has to know that there is one. */
  const named = ({ address }: Hub) => (address === HUB ? undefined : address);
  const browsersOf = ({ key, hub, signer }: OwnKey) => whatIsMine(key, hub, { signer, memory, day: today }).browsers;

  const look = async (): Promise<You> => {
    const { its } = await here(around);
    if (!its) return { is: "new", waits: [] };
    const list = await ownList(its.key, its.hub).whole().catch(() => null); // without the hub the spare key can still be written down
    if (list?.over) return { is: "out", day: dayInWords(list.over), waits: [] };
    const nameOf = (address: string) => list?.maps.find((m) => m.address === address)?.name || address.slice(0, SHORT);
    const browsers = await browsersOf(its).all().catch(() => null);
    return {
      is: its.spare ? "here" : its.signer ? "paper" : "none",
      waits: Object.keys(its.moving?.signs ?? {}).map(nameOf),
      browsers: browsers && browsers.map(({ id, name, day, came }) => ({ id, name, since: dayInWords(day), isLeaving: came === null })),
    };
  };
  const theirKey = async (): Promise<OwnKey> => {
    const { its } = await here(around);
    if (!its) throw new Error("This computer has no key yet.");
    return its;
  };

  /** The spare key that they have typed to lock out all others, or to let this computer in. When this one was locked out itself, it can be a newer one than what lies here. */
  const typedFor = async (typed: unknown, its: OwnKey | null) => read(typed, its && (await ownList(its.key, its.hub).whole())?.over ? null : its);
  const whyNothing = async (spare: string, hub: Hub) => {
    const day = await replacedOn(spare, hub);
    return new Error(day ? isReplaced(day) : NOTHING_WITH_IT);
  };

  /**
   * All places of theirs go from one key to the next. The new one stands on this computer before anything changes elsewhere, so it can break off anywhere. A new
   * spare key lies here, too, until they have written it down. "isNew": this one is. "isAnother": they want one in its place.
   */
  const move = async (spare: string, { isNew = false, isAnother = false } = {}): Promise<HowItWent> => {
    const { text, its } = await here(around);
    const hub = hubOf(its);
    const { from, to, fresh } = await nextFrom(spare, its && { ...keysIn(its), hasSpare: Boolean(its.spare) }, hub, { isAnother });
    if (!from) throw await whyNothing(spare, hub);
    const moving = await getReady(from, to, spare, { hub, memory });
    const toWriteDown = fresh ?? (isNew ? spare : null);
    const kept = await keep(around, text, changedKey(text ?? textOfKey(to.own, named(hub)), { ...inTheFile(to, its), ...(toWriteDown && { spare: await onPaper(toWriteDown) }), moving }));
    return goOnWith(kept);
  };

  const goOnWith = async (text: string): Promise<HowItWent> => {
    const its = readKey(text) as OwnKey;
    if (!its.moving) return { you: await look(), maps: [] };
    const { left, maps } = await goOn(its.moving, keysIn(its), { hub: its.hub, memory, day: today() });
    await keep(around, text, changedKey(text, { moving: left }));
    return { you: await look(), maps: maps.map(atOneMap) };
  };

  return {
    look,
    show: async () => {
      const { its } = await here(around);
      if (!its?.spare) throw new Error("It isn't on this computer any more.");
      return { spare: its.spare, hub: named(its.hub) };
    },
    /**
     * They have it elsewhere, and show it with its last letters. From now on it isn't here any more, and their list says so. When the hub doesn't hear that,
     * the next time that they lock out a computer they get a new one, which is as good.
     */
    written: async ({ last }) => {
      const { text, its } = await here(around);
      if (!its?.spare) return look();
      if (typeof last !== "string" || last.trim().toUpperCase() !== its.spare.slice(-LAST)) throw new Error("That isn't how it ends. Look at it once more, where you have written it down.");
      await keep(around, text, changedKey(text!, { spare: undefined }));
      await ownList(its.key, its.hub).onPaper().catch(() => {});
      return look();
    },
    /** For a key that is older than any spare one. */
    make: async () => {
      const { its } = await here(around);
      if (!its || its.signer) return { you: await look(), maps: [] };
      return move(newSpare(), { isNew: true });
    },
    /** Somebody has seen the one that they have, or can have. So they type it once more, and get another one for it. */
    another: async ({ spare }) => {
      const { its } = await here(around);
      return move(await typedFor(spare, its), { isAnother: true });
    },
    "lock-out": async ({ spare }) => {
      const { its } = await here(around);
      return move(await typedFor(spare ?? its?.spare, its));
    },
    /**
     * A computer without a key, or one that was locked out, gets the key of now. Nobody else is locked out by that. But when their key lay in a browser until
     * now, a page from the hub has had it. So this computer takes the next one, and the browser is out.
     */
    "let-in": async ({ spare: typed }) => {
      const { text, its } = await here(around);
      const [spare, hub] = [await typedFor(typed, its), hubOf(its)];
      const newest = await newestFrom(spare, hub);
      if (!newest) throw await whyNothing(spare, hub);
      if ((await ownList(newest.own, hub).whole())?.isInABrowser) return { ...(await move(spare)), tookOver: true } satisfies HowItWent;
      const next: KeysHere<string> = { ...newest, signer: await signerOf(spare) };
      await keep(around, text, changedKey(text ?? textOfKey(next.own, named(hub)), inTheFile(next, its)));
      return { you: await look(), maps: [] } satisfies HowItWent;
    },
    "go-on": async () => {
      const { text } = await here(around);
      return text === null ? { you: await look(), maps: [] } : goOnWith(text);
    },

    connect: async () => {
      const its = await theirKey();
      const why = await browsersOf(its).isFull();
      if (why) throw new Error(why);
      return code.make(its.hub);
    },
    waits: () => code.look(),
    number: async ({ number }) => {
      const said = await code.isIt(number);
      if (said.is !== "right") return said;
      const { key, name } = said.came;
      await browsersOf(await theirKey()).connect({ key, name, day: today() });
      await code.end();
      return { is: "connected", name, you: await look() };
    },
    disconnect: async ({ id }) => {
      const { but } = await browsersOf(await theirKey()).disconnect(String(id));
      return { you: await look(), but };
    },
  };
}

const LAST = 4;
/** What stands in the file from now on, in the place of what lies there. A spare key goes with the keys that it has made. */
const inTheFile = ({ own, nth, signer }: KeysHere<string>, before: OwnKey | null) => ({ key: own, nth, signer, ...(signer !== before?.signer && { spare: undefined }) });

const atOneMap = (one: Moved): AtOneMap => ({
  name: one.name || one.address.slice(0, SHORT),
  short: one.address.slice(0, SHORT),
  is: one.is,
  ...(one.is === "not yet" && { but: one.but }),
  ...(one.is === "moved" ? { ...one.since, knows: one.knows.length } : { links: [], people: [], knows: 0 }),
});
