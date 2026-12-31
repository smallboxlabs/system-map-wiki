// Whose is it? From somebody's own key comes all that they need for one place in the hub: its address, the proof that it is theirs, and a key. And from the
// secret in a link comes what somebody needs who has got it. docs/links.md says how, so that somebody else can do it too. None of this may ever change: every
// link would be another one.

import { openHalfOf } from "./hpke.ts";
import { byChance, inBytes, inLetters, KEY, OWN } from "./letters.ts";
import { type Opens, sha256, utf8, versionOf } from "./lock.ts";
import type { Waiting } from "./packets.ts";

/** Maps and lists stand beside each other in the hub. */
export type Kind = "maps" | "lists";

export type Theirs = {
  address: string;
  /** It opens the list of what somebody has sent. Of a map it is the secret in its first link, when it was sent before there was a list of who gets in. */
  key: string;
  /** Whoever has it may change what stands at this address. The hub gets it, and it is good for nothing else. */
  proof: string;
};

/** A key that somebody can use, and nobody can take out again. A browser keeps one like this. */
export type Hidden = Awaited<ReturnType<typeof crypto.subtle.importKey>>;
/** Somebody's own key, or the one of a browser that they have connected. What is made from it is the same, whether it stands there in letters or is hidden. */
export type Key = string | Hidden;

/** So many letters of an address are its short name. They are by chance, and all others are made from the proof. */
export const SHORT = 7;
const BEHIND = 15; // together they are as long as sixteen bytes in letters, and a link still fits into one line of a mail

export async function hidden(key: string, size = OWN): Promise<Hidden> {
  const its = inBytes(key, size);
  if (!its) throw new Error("This is no key of System Map Wiki.");
  return crypto.subtle.importKey("raw", its, "HKDF", false, ["deriveBits"]);
}

/** Another key for every purpose, made from somebody's own one (HKDF), or from one that is as long as the secret in a link. None of them tells anything about that one, or about another. */
export async function madeFrom(key: Key, what: string, size: number, itsSize = OWN): Promise<string> {
  const all = typeof key === "string" ? await hidden(key, itsSize) : key;
  return inLetters(new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: utf8(`system-map-wiki: ${what}`) }, all, size * 8)));
}

/** An address says itself whose it is, because only one proof fits it. So the hub has to remember nobody. */
export async function theirs(own: Key, kind: Kind, name: string): Promise<Theirs> {
  const [key, proof] = [await madeFrom(own, `opens ${kind}/${name}`, KEY), await madeFrom(own, `changes ${kind}/${name}`, OWN)];
  return { address: name + inLetters(await sha256(utf8(name + proof))).slice(-BEHIND), key, proof };
}

/** With what somebody comes to a map: the proof that they show at the hub, and what opens their box. In that one lie the keys of the map. */
export type Shows = { proof: string; opens: Opens };

/** An invitation has a longer secret than a link. So everybody who has one sees what it is, also when it opens nothing any more. */
export const isInvitation = (secret: string): boolean => inBytes(secret, OWN) !== null;
const sizeOf = (secret: string) => (isInvitation(secret) ? OWN : KEY);
/** Everybody makes this who has a link or an invitation, from the secret in it. */
export async function madeOf(secret: string): Promise<{ proof: string; opens: string }> {
  return { proof: await madeFrom(secret, "comes in", OWN, sizeOf(secret)), opens: await madeFrom(secret, "opens the box", KEY, sizeOf(secret)) };
}

/**
 * What the hub keeps at a place of somebody, so that only their spare key puts another key there. It is another one at every map, so it doesn't show which
 * places belong together. Whoever comes with the spare key shows the salt and the half that is known, and the hub sees that this is the guard. When another
 * spare key waits, a second one "waits" there, and "counts" is the first day on which that one is as good.
 */
export type Guards = { guard: string; waits?: string; counts?: number };
export type Guard = { salt: string; puts: Guards };
export async function guardAt(own: Key, hub: string, address: string, signer: string, next?: Waiting): Promise<Guard> {
  const salt = await madeFrom(own, `guards my place at ${new URL(hub).origin}/${address}`, OWN);
  const of = (half: string) => versionOf(utf8(half + salt));
  return { salt, puts: { guard: await of(signer), ...(next && { waits: await of(next.signer), counts: next.from }) } };
}

/**
 * Somebody comes with their own key. "open" is the half that others may know: with it, and with what "opens" says that they know, they lock something for this
 * one. A key that nobody can take out lies in a browser, and the page there comes from the hub. So nobody lets that one do more than read and ask.
 */
export type Own = { proof: string; opens: { closed: string; knows: string }; open: string; guard?: Guard; isInABrowser?: true };
/** The half that others may know, in letters. */
export const openOf = async (closed: string): Promise<string> => inLetters(await openHalfOf(inBytes(closed, OWN)!));

/**
 * It is another one at every hub and every address, so what whoever looks after one list knows of somebody is good for no other one. Only whoever has sent a
 * map first shows the proof that its address was made from. "signer" is the known half of their spare key, when they have one, and "next" the one that waits.
 */
export async function ownAt(own: Key, hub: string, address: string, signer?: string, next?: Waiting): Promise<Own> {
  const at = `${new URL(hub).origin}/${address}`;
  const [first, proof, closed, knows] = [await theirs(own, "maps", address.slice(0, SHORT)), await madeFrom(own, `comes in at ${at}`, OWN), await madeFrom(own, `opens my box at ${at}`, OWN), await madeFrom(own, `knows who fills my box at ${at}`, OWN)];
  return { proof: first.address === address ? first.proof : proof, opens: { closed, knows }, open: await openOf(closed), ...(signer && { guard: await guardAt(own, hub, address, signer, next) }), ...(typeof own !== "string" && { isInABrowser: true }) };
}

/**
 * Somebody opens a map from their own list in a window of their own. That one comes with a secret, too, and has two halves as they have themselves: so whoever
 * looks after the list locks the next keys for it, and never sees its secret.
 */
export async function itsOwn(secret: string): Promise<Own> {
  const [proof, closed, knows] = [await madeFrom(secret, "comes in", OWN, KEY), await madeFrom(secret, "opens my box", OWN, KEY), await madeFrom(secret, "knows who fills my box", OWN, KEY)];
  return { proof, opens: { closed, knows }, open: await openOf(closed) };
}
/** A browser that somebody has connected opens each of their maps with a secret like the one of a window. It is made from the key of that browser, so their computers know it, too, and nobody has to tell it. */
export const secretAt = (browser: Key, hub: string, address: string): Promise<string> => madeFrom(browser, `a window at ${new URL(hub).origin}/${address}`, KEY);
/** With what a page comes that was opened with this. */
export const shownBy = ({ secret, window }: { secret: string; window?: string }): Promise<Shows> => (window === undefined ? madeOf(secret) : itsOwn(window));

/** On a card stands what a way in is. This opens the cards of the links and invitations that one of them has made, and "list" is the key of the whole list. */
export const opensCards = (list: string, by: string): Promise<string> => madeFrom(list, `opens the cards of ${by}`, KEY, KEY);
/** And this the cards of the people themselves. Only whoever looks after the list has it, so nobody writes a card for themselves. */
export const opensTheirCards = (list: string): Promise<string> => madeFrom(list, "opens the cards of people", KEY, KEY);

/** What somebody leaves who says yes to an invitation is only for whoever looks after the list. They have the closed half, and in the invitation lies the open one. */
export async function forAnswers(list: string): Promise<{ closed: string; open: string }> {
  const closed = await madeFrom(list, "opens the answers", OWN, KEY);
  return { closed, open: await openOf(closed) };
}
/** The secret that both know for that: whoever has the invitation, and whoever can read its card. */
export const saysYes = (secret: string): Promise<string> => madeFrom(secret, "says yes", OWN);
/** And when somebody gives their place another key. "knows" is what stood on their card until then. */
export const saysAnotherKey = (knows: string): Promise<string> => madeFrom(knows, "another key", OWN);
/** And when they put a way in on the list that belongs to them, such as a window. So nobody else can say of one that it is theirs. */
export const saysItsMine = (knows: string): Promise<string> => madeFrom(knows, "a way in of mine", OWN);

/**
 * The ticket for one question at a link: whoever has asked it takes it back with that. "own" is a key of theirs, wherever they have asked, and "question" the
 * name at which it stands. The hub gets a hash of it, and sees the ticket itself only when somebody uses it.
 */
export const ticketFor = (own: Key, address: string, question: string): Promise<string> => madeFrom(own, `takes back questions/${address}/${question}`, OWN);

/** The short name of something that was never sent before. */
export const newName = (): string => byChance(KEY).slice(-SHORT);
/** The short name of the list of what somebody has sent. */
export const listName = async (own: Key): Promise<string> => (await madeFrom(own, "the list", KEY)).slice(-SHORT);
