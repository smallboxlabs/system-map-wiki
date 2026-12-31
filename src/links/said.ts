// What people ask at a map, and answer there. Each piece is locked by itself, before it goes, and the hub keeps it beside the map. Whoever may ask there can
// read all of it and add something. Whoever has sent the map can delete, and whoever has asked a question can take it back with the ticket for it, as long as
// nobody has answered. What the pieces mean, this part doesn't know.

import { NOTHING_HERE, type Place, removeSaid, say, saySeen, whatWasSaid } from "./hub.ts";
import { type Key, type Shows, shownBy, ticketFor } from "./keys.ts";
import { byChance, KEY } from "./letters.ts";
import type { Link } from "./link.ts";
import { A_PIECE, lock, unlock } from "./lock.ts";
import { openBox, openName } from "./ways.ts";

/**
 * A question stands at a name of its own, and an answer at "<question>/<answer>". Without a text it can't be opened, or it isn't in its place. "nth" is its
 * number: they come in this order. "by" says who it was, when the hub knows it: the owner, or somebody on the list, with the name that stands there. Everybody
 * else has come with a link, and nobody has looked at the name that they have typed.
 */
export type Piece = { nth: number; at: string; text: string | null; by?: "owner" | { name: string } };
/** So many questions can be open at one map. The hub says no to one more. */
export const MOST_QUESTIONS = 100;
/** One after the other. An answer that doesn't say where it goes is for the question that has just gone there. */
export type Step = { question: string } | { answer: string; to?: string } | { remove: string; answers: number };

/** A step before it goes. Only a question has a ticket. */
type Ready = { ticket: string | undefined } & ({ at: string; text: string } | { remove: string; answers: number });

/** Everything that was said there, and which version of the map stands there now. "me" and "seen" are only for whoever is on the list: who they are there, and up to which number they have seen it. */
export type AllOfIt = { pieces: Piece[]; number: number; me?: Me; seen?: number };
type Me = NonNullable<Piece["by"]>;

export type AtTheLink = {
  /** Null: nobody gets in with this link any more. */
  read(): Promise<AllOfIt | null>;
  /** Does this where these pieces stand, and gives what stands there then, as far as this program knows. Null: a question wasn't deleted, because somebody has answered since. */
  do(steps: readonly Step[], pieces: readonly Piece[]): Promise<Piece[] | null>;
  /** Whoever has sent the map has seen everything up to this number. */
  saw(nth: number): Promise<void>;
};

const TRIES = 4;

/**
 * "ownKey" gives a key of whoever asks here, and the tickets for their questions are made from it. Nobody is asked for it before it is needed. Without one there
 * are no tickets. "canDelete": whether they may take away every question there, because then they need none for that.
 */
export const atTheLink = (link: Link, ownKey?: OwnKey, canDelete = () => false): AtTheLink =>
  whatIsSaid({ hub: { address: link.hub }, kind: "questions", address: link.address }, shownBy(link), { isOnTheList: link.window !== undefined, ownKey, canDelete });

type OwnKey = () => Key | Promise<Key>;

type How = { isOnTheList: boolean; ownKey?: OwnKey | undefined; canDelete?: () => boolean };

/** The same for whoever comes with this. "place" is where the questions of a map stand. */
export function whatIsSaid(place: Place, shows: Promise<Shows>, { isOnTheList, ownKey, canDelete = () => false }: How): AtTheLink {
  const { address } = place;
  let me: Me | undefined; // only the owner has no name on the list
  /** The key for asking by now, and its number. Null, as long as nobody has looked, and when the map has got another one. */
  let now: { nth: number; key: string } | null = null;
  /** What stood there at the last look, and with which tag the hub knows that again. */
  let had: { tag: string | null; all: AllOfIt } | null = null;
  const ticket = async (question: string) => ownKey && ticketFor(await ownKey(), address, question);

  async function read(): Promise<AllOfIt | null> {
    const { proof, opens } = await shows;
    const its = await whatWasSaid(place, proof, now && had?.tag); // the key for asking comes with all of it. So whoever needs that one gets everything
    if (its === "nothing new") return had!.all;
    if (!its) return null;
    const { ask = {}, name: myName } = (await openBox(address, its.way, its.lock, its.box, opens)) ?? {};
    const key = ask[its.lock];
    me = !isOnTheList ? undefined : myName ? { name: myName } : "owner";
    now = key ? { nth: its.lock, key } : null;
    const names = new Map(await Promise.all(its.names.map(async ({ way, lock: which, name }) => [way, await openName({ way, name, key: ask[which] })] as const)));
    const pieces = await Promise.all(its.said.map(async ({ nth, at, lock: which, locked, way }): Promise<Piece> => {
      const [opened, name] = [await unlock(locked, ask[which] ?? "", at, A_PIECE), way && names.get(way)];
      return { nth, at, text: "text" in opened ? opened.text : null, ...(way && way === its.owner ? { by: "owner" } : name ? { by: { name } } : {}) };
    }));
    had = { tag: its.tag, all: { pieces, number: its.number, ...(me && { me }), ...(its.seen !== undefined && { seen: its.seen }) } };
    return had.all;
  }

  /** The key of now. Whoever has read what stands there knows it already. */
  async function theKey(): Promise<{ nth: number; key: string }> {
    if (!now && !(await read())) throw new Error(NOTHING_HERE);
    if (!now) throw new Error("With this link nobody can ask.");
    return now;
  }

  /** Puts one piece there. When the map has got another key in this moment, it is locked once more with that one. */
  async function put({ at, text, ticket }: { at: string; text: string; ticket: string | undefined }): Promise<number> {
    for (let round = 0; round < TRIES; round++) {
      const { nth, key } = await theKey();
      const itsNumber = await say(place, (await shows).proof, { at, lock: nth, locked: await lock(text, key, at, A_PIECE), ticket });
      if (itsNumber !== null) return itsNumber;
      now = null;
    }
    throw new Error("Whoever has sent this map is changing who gets in right now. Try it again in a moment.");
  }

  return {
    read,
    async do(steps, pieces) {
      const { proof } = await shows;
      let question = "";
      const ready = await Promise.all(steps.map(async (step): Promise<Ready> => {
        if ("remove" in step) return { ...step, ticket: canDelete() ? undefined : await ticket(step.remove) };
        const name = byChance(KEY);
        const [at, text] = "question" in step ? [(question = name), step.question] : [`${step.to ?? question}/${name}`, step.answer];
        await lock(text, name, at, A_PIECE); // only to see that it isn't too long. So nothing goes when one of them is
        return { at, text, ticket: "question" in step ? await ticket(name) : undefined };
      }));
      let then = [...pieces];
      for (const step of ready) {
        if ("text" in step) then.push({ nth: await put(step), at: step.at, text: step.text, ...(me && { by: me }) });
        else if (await removeSaid(place, proof, step.remove, step.answers, step.ticket)) then = then.filter(({ at }) => at.split("/")[0] !== step.remove);
        else return null;
      }
      return then;
    },
    saw: async (nth) => saySeen(place, (await shows).proof, nth),
  };
}
