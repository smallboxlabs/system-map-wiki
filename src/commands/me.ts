// What belongs to somebody, and to no map: their spare key, and what they do when they have lost a computer. No terminal shows any of it, and none asks for
// the spare key, because an AI can read what stands there. So it happens in a window of their browser that this command opens for them.

import { dayInWords } from "../core/index.ts";
import { keyFileIn, rememberedIn } from "../files/index.ts";
import { changedKey, dayWhenOver, fromPaper, getReady, goOn, type Hub, HUB, type KeysHere, keysIn, type Moved, newestFrom, newKey, newSpare, nextFrom, onPaper, type OwnKey, readKey, SHORT, signerOf, textOfKey } from "../links/index.ts";
import { type AtOneMap, type Deeds, type HowItWent, leadOnce, openForOne, type You } from "../server/index.ts";
import type { Around } from "./around.ts";

const AT_THE_SAME_TIME = "Another command has changed your key on this computer in the same moment. Try it once more.";
const NOTHING_WITH_IT = "Nothing was ever sent with this spare key, and nobody has said yes to an invitation with it. So there is nothing to let this computer into.";

/** Opens the window, and is done when somebody closes it. "typed" is the hub in which their maps stand: a computer without a key can't know that by itself. */
export async function me(around: Around, typed?: string): Promise<boolean> {
  const { its } = await here(around);
  const hub = typed === undefined ? { address: HUB } : hubIn(typed);
  if (its && typed !== undefined && its.hub.address !== hub.address) throw new Error(`The key on this computer is for ${its.hub.address}. Another hub needs a key of its own.`);
  return inAWindow(around, deedsOf(around, hub), "It shows your spare key, and there you lock out a computer that you have lost.");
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
  if (its?.signer && its.signer !== (await signerOf(spare))) throw new Error("This is a spare key, and not the one that belongs to this computer.");
  return spare;
}

/* ---------- what the window can do ---------- */

function deedsOf(around: Around, theirs: Hub): Deeds {
  const { home, today } = around;
  const memory = rememberedIn(home);
  const hubOf = (its: OwnKey | null): Hub => its?.hub ?? theirs;
  /** Where it is ours, nobody has to know that there is one. */
  const named = ({ address }: Hub) => (address === HUB ? undefined : address);

  const look = async (): Promise<You> => {
    const { its } = await here(around);
    if (!its) return { is: "new", waits: [] };
    const day = await dayWhenOver(its.key, its.hub).catch(() => null); // without the hub the spare key can still be written down
    if (day) return { is: "out", day: dayInWords(day), waits: [] };
    return { is: its.spare ? "here" : its.signer ? "paper" : "none", waits: Object.keys(its.moving?.signs ?? {}).map((address) => address.slice(0, SHORT)) };
  };

  /** All places of theirs go from one key to the next. The new one stands on this computer before anything changes elsewhere, so it can break off anywhere. */
  const move = async (spare: string, { isNew = false } = {}): Promise<HowItWent> => {
    const { text, its } = await here(around);
    const hub = hubOf(its);
    const { from, to } = await nextFrom(spare, its && keysIn(its), hub);
    if (!from) throw new Error(NOTHING_WITH_IT);
    const moving = await getReady(from, to, spare, { hub, memory });
    const kept = await keep(around, text, changedKey(text ?? textOfKey(to.own, named(hub)), { ...inTheFile(to), ...(isNew && { spare: await onPaper(spare) }), moving }));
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
    /** They have it elsewhere, and show it with its last letters. From now on it isn't here any more. */
    written: async ({ last }) => {
      const { text, its } = await here(around);
      if (!its?.spare) return look();
      if (typeof last !== "string" || last.trim().toUpperCase() !== its.spare.slice(-LAST)) throw new Error("That isn't how it ends. Look at it once more, where you have written it down.");
      await keep(around, text, changedKey(text!, { spare: undefined }));
      return look();
    },
    /** For a key that is older than any spare one. */
    make: async () => {
      const { its } = await here(around);
      if (!its || its.signer) return { you: await look(), maps: [] };
      return move(newSpare(), { isNew: true });
    },
    "lock-out": async ({ spare }) => {
      const { its } = await here(around);
      return move(await read(its?.spare ?? spare, its));
    },
    /** A computer without a key, or one that was locked out, gets the key of now. Nobody else is locked out by that. */
    "let-in": async ({ spare: typed }) => {
      const { text, its } = await here(around);
      const spare = await read(typed, its);
      const newest = await newestFrom(spare, hubOf(its));
      if (!newest) throw new Error(NOTHING_WITH_IT);
      const next: KeysHere = { ...newest, signer: await signerOf(spare) };
      await keep(around, text, changedKey(text ?? textOfKey(next.own, named(hubOf(its))), inTheFile(next)));
      return look();
    },
    "go-on": async () => {
      const { text } = await here(around);
      return text === null ? { you: await look(), maps: [] } : goOnWith(text);
    },
  };
}

const LAST = 4;
const inTheFile = ({ own, nth, signer }: KeysHere) => ({ key: own, nth, signer });

const atOneMap = (one: Moved): AtOneMap => ({
  name: one.name || one.address.slice(0, SHORT),
  is: one.is,
  ...(one.is === "not yet" && { but: one.but }),
  ...(one.is === "moved" ? { ...one.since, knows: one.knows.length } : { links: [], people: [], knows: 0 }),
});
