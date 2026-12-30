// Whose is it? From somebody's own key comes all that they need for one place in the hub: its address, the key that opens what stands there, and the
// proof that it is theirs. docs/links.md says how, so that somebody else can do it too. None of this may ever change: every link would be another one.

import { byChance, inBytes, inLetters, KEY, OWN } from "./letters.ts";
import { sha256, utf8 } from "./lock.ts";

/** Maps and lists stand beside each other in the hub. */
export type Kind = "maps" | "lists";

export type Theirs = {
  address: string;
  /** It stands in the link, and opens what stands at this address. */
  key: string;
  /** Whoever has it may change what stands at this address. The hub gets it, and it is good for nothing else. */
  proof: string;
};

/** So many letters of an address are its short name. They are by chance, and all others are made from the proof. */
export const SHORT = 7;
const BEHIND = 15; // together they are as long as sixteen bytes in letters, and a link still fits into one line of a mail

/** Another key for every purpose, made from somebody's own one (HKDF). None of them tells anything about the own one, or about another. */
async function madeFrom(own: string, what: string, size: number): Promise<string> {
  const its = inBytes(own, OWN);
  if (!its) throw new Error("This is no key of System Map Wiki.");
  const all = await crypto.subtle.importKey("raw", its, "HKDF", false, ["deriveBits"]);
  return inLetters(new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: utf8(`system-map-wiki: ${what}`) }, all, size * 8)));
}

/** An address says itself whose it is, because only one proof fits it. So the hub has to remember nobody. */
export async function theirs(own: string, kind: Kind, name: string): Promise<Theirs> {
  const [key, proof] = [await madeFrom(own, `opens ${kind}/${name}`, KEY), await madeFrom(own, `changes ${kind}/${name}`, OWN)];
  return { address: name + inLetters(await sha256(utf8(name + proof))).slice(-BEHIND), key, proof };
}

/** The short name of something that was never sent before. */
export const newName = (): string => byChance(KEY).slice(-SHORT);
/** The short name of the list of what somebody has sent. */
export const listName = async (own: string): Promise<string> => (await madeFrom(own, "the list", KEY)).slice(-SHORT);
