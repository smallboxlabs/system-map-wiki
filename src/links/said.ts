// What people ask at a link, and answer there. Each piece is locked by itself, before it goes, and the hub keeps it beside the map. Whoever has the link to
// ask can read all of it and add something. Whoever has sent the map can delete, and whoever has asked a question can take it back with the ticket for it, as
// long as nobody has answered. What the pieces mean, this part doesn't know.

import { removeSaid, say, saySeen, type Place, whatWasSaid } from "./hub.ts";
import { madeOf, ticketFor } from "./keys.ts";
import { byChance, KEY } from "./letters.ts";
import type { Link } from "./link.ts";
import { A_PIECE, lock, unlock } from "./lock.ts";

/** A question stands at a name of its own, and an answer at "<question>/<answer>". Without a text it can't be opened, or it isn't in its place. "nth" is its number: they come in this order. */
export type Piece = { nth: number; at: string; text: string | null };
/** So many questions can be open at one map. The hub says no to one more. */
export const MOST_QUESTIONS = 100;
/** One after the other. An answer that doesn't say where it goes is for the question that has just gone there. */
export type Step = { question: string } | { answer: string; to?: string } | { remove: string; answers: number };

/** A step before it goes. Only a question has a ticket. */
type Ready = { ticket: string | undefined } & ({ at: string; text: string; locked: Uint8Array<ArrayBuffer> } | { remove: string; answers: number });

export type AtTheLink = {
  /** Everything that was said there. "seen" is only for whoever has sent the map: up to this number they have seen it. Null: nobody can ask with this link any more. */
  read(): Promise<{ pieces: Piece[]; seen?: number } | null>;
  /** Does this where these pieces stand, and gives what stands there then, as far as this program knows. Null: a question wasn't deleted, because somebody has answered since. */
  do(steps: readonly Step[], pieces: readonly Piece[]): Promise<Piece[] | null>;
  /** Whoever has sent the map has seen everything up to this number. */
  saw(nth: number): Promise<void>;
};

/** "ownKey" gives a key of whoever asks here, and the tickets for their questions are made from it. Nobody is asked for it before it is needed. Without one there are no tickets. */
export function atTheLink({ hub, address, asks, deletes }: Link, ownKey?: () => string | Promise<string>): AtTheLink {
  if (!asks) throw new Error("With this link nobody can ask.");
  const place: Place = { hub: { address: hub }, kind: "questions", address };
  const made = madeOf(asks);
  /** Whoever has sent the map comes as that, so their own words aren't new to them. */
  const proof = async () => deletes ?? (await made).proof;
  const ticket = async (question: string) => ownKey && ticketFor(await ownKey(), address, question);

  return {
    async read() {
      const its = await whatWasSaid(place, await proof());
      if (!its) return null;
      const { opens } = await made;
      const pieces = await Promise.all(its.said.map(async ({ nth, at, locked }): Promise<Piece> => {
        const opened = await unlock(locked, opens, at, A_PIECE);
        return { nth, at, text: "text" in opened ? opened.text : null };
      }));
      return { pieces, ...(its.seen !== undefined && { seen: its.seen }) };
    },
    async do(steps, pieces) {
      const { opens } = await made;
      let question = "";
      // locked before the first one goes, so nothing goes when one of them is too long
      const ready = await Promise.all(steps.map(async (step): Promise<Ready> => {
        if ("remove" in step) return { ...step, ticket: deletes ? undefined : await ticket(step.remove) };
        const name = byChance(KEY);
        const [at, text] = "question" in step ? [(question = name), step.question] : [`${step.to ?? question}/${name}`, step.answer];
        return { at, text, locked: await lock(text, opens, at, A_PIECE), ticket: "question" in step ? await ticket(name) : undefined };
      }));
      let now = [...pieces];
      for (const step of ready) {
        if ("locked" in step) now.push({ nth: await say(place, await proof(), step.at, step.locked, step.ticket), at: step.at, text: step.text });
        else if (await removeSaid(place, await proof(), step.remove, step.answers, step.ticket)) now = now.filter(({ at }) => at.split("/")[0] !== step.remove);
        else return null;
      }
      return now;
    },
    saw: async (nth) => saySeen(place, await proof(), nth),
  };
}
