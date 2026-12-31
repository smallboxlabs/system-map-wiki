// Whose is it? From somebody's own key comes all that they need for one place in the hub: its address, the proof that it is theirs, and a key. And from the
// secret in a link comes what somebody needs who has got it. docs/links.md says how, so that somebody else can do it too. None of this may ever change: every
// link would be another one.

import { byChance, inBytes, inLetters, KEY, OWN } from "./letters.ts";
import { sha256, utf8 } from "./lock.ts";

/** Maps and lists stand beside each other in the hub. */
export type Kind = "maps" | "lists";

export type Theirs = {
  address: string;
  /** It opens the list of what somebody has sent. Of a map it is the secret in its first link, when it was sent before there was a list of who gets in. */
  key: string;
  /** Whoever has it may change what stands at this address. The hub gets it, and it is good for nothing else. */
  proof: string;
};

/** So many letters of an address are its short name. They are by chance, and all others are made from the proof. */
export const SHORT = 7;
const BEHIND = 15; // together they are as long as sixteen bytes in letters, and a link still fits into one line of a mail

/** Another key for every purpose, made from somebody's own one (HKDF), or from one that is as long as the secret in a link. None of them tells anything about that one, or about another. */
async function madeFrom(key: string, what: string, size: number, itsSize = OWN): Promise<string> {
  const its = inBytes(key, itsSize);
  if (!its) throw new Error("This is no key of System Map Wiki.");
  const all = await crypto.subtle.importKey("raw", its, "HKDF", false, ["deriveBits"]);
  return inLetters(new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: utf8(`system-map-wiki: ${what}`) }, all, size * 8)));
}

/** An address says itself whose it is, because only one proof fits it. So the hub has to remember nobody. */
export async function theirs(own: string, kind: Kind, name: string): Promise<Theirs> {
  const [key, proof] = [await madeFrom(own, `opens ${kind}/${name}`, KEY), await madeFrom(own, `changes ${kind}/${name}`, OWN)];
  return { address: name + inLetters(await sha256(utf8(name + proof))).slice(-BEHIND), key, proof };
}

/** With what somebody comes to a map: the proof that they show at the hub, and the key that opens their box. In that one lie the keys of the map. */
export type Shows = { proof: string; opens: string };
/** Everybody makes this who has a link, from the secret in it. */
export const madeOf = async (secret: string): Promise<Shows> => ({ proof: await madeFrom(secret, "comes in", OWN, KEY), opens: await madeFrom(secret, "opens the box", KEY, KEY) });
/** And whoever has sent the map comes with their own key. "name" is the short name of the map. */
export const ownAt = async (own: string, name: string): Promise<Shows> => ({ proof: (await theirs(own, "maps", name)).proof, opens: await madeFrom(own, `opens my box at maps/${name}`, KEY) });

/** On a card stands what a way in is, for whoever looks after the list. This opens all cards that were written by one of them, and "list" is the key of the whole list. */
export const opensCards = (list: string, by: string): Promise<string> => madeFrom(list, `opens the cards of ${by}`, KEY, KEY);

/**
 * The ticket for one question at a link: whoever has asked it takes it back with that. "own" is a key of theirs, wherever they have asked, and "question" the
 * name at which it stands. The hub gets a hash of it, and sees the ticket itself only when somebody uses it.
 */
export const ticketFor = (own: string, address: string, question: string): Promise<string> => madeFrom(own, `takes back questions/${address}/${question}`, OWN);

/** The short name of something that was never sent before. */
export const newName = (): string => byChance(KEY).slice(-SHORT);
/** The short name of the list of what somebody has sent. */
export const listName = async (own: string): Promise<string> => (await madeFrom(own, "the list", KEY)).slice(-SHORT);
