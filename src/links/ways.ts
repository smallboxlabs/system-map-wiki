// Who gets in at a map, as the app of whoever looks after its list keeps it. Each way in has a line in the hub: in its box lie the keys for whoever comes
// that way, and on its card stands what it is. The hub can open neither. What somebody may do, and until when, both have to say: the hub, which lets people
// in, and the card, which the hub can't write. So the hub gives nobody a right by itself, and nobody gets more by writing more onto a card.

import type { Line, Listed } from "./hub.ts";
import { forAnswers, itsOwn, madeOf, opensCards, opensTheirCards, type Own, saysAnotherKey, saysItsMine, saysYes } from "./keys.ts";
import { byChance, fromBase64, inBase64, KEY } from "./letters.ts";
import { A_PIECE, lock, type Locks, type Opens, unlock, utf8, versionOf } from "./lock.ts";
import { ALL, type Answer, type Box, type Card, MAY, readAnswer, readBox, readCard, STRONG, textOfBox, textOfCard } from "./packets.ts";

/**
 * "way" is its name, by chance. "by" is the way in of whoever has made it or let this one in. "proof" is the hash of what a person shows, and "questions" says
 * how many came by it and are still there. "isNew": this person has said yes, and nobody who looks after the list has taken it in yet. "hasMoved": the same
 * for another key at their place. "takes": they want to be the owner. With a "guard" only their spare key puts another key there.
 */
export type WayIn = Card & { way: string; by: string; proof: string; questions: number; isNew?: true; hasMoved?: true; takes?: true; guard?: string };

/** An older box never passes for a newer one, because the number of the key belongs to its place. */
const placeOfBox = (address: string, way: string, nth: number) => `${address}/${way}/${nth}`;
const placeOfCard = (address: string, way: string) => `${address}/${way}`;
const placeOfAnswer = (address: string, way: string, nth: number) => `${placeOfBox(address, way, nth)}/answer`;
const placeOfKey = (address: string, way: string, nth: number) => `${placeOfBox(address, way, nth)}/another key`;
const placeOfName = (way: string) => `names/${way}`;

const isSomebody = ({ kind }: Pick<Listed, "kind">) => kind === "owner" || kind === "person";
/** A window, or a browser that somebody has connected. Both are of one person, and there they do what that one does. */
const isTheirOwn = ({ kind }: Pick<Listed, "kind">) => kind === "window" || kind === "browser";

const opened = async (locked: string, key: Opens, where: string): Promise<string | null> => {
  const its = await unlock(fromBase64(locked), key, where, A_PIECE);
  return "text" in its ? its.text : null;
};

/** The keys that lie in somebody's box. "nth" is the number of the key that the map is locked with. Null: it doesn't open, or it is none. */
export async function openBox(address: string, way: string, nth: number, box: Uint8Array<ArrayBuffer>, opens: Opens): Promise<Box | null> {
  const its = await unlock(box, opens, placeOfBox(address, way, nth), A_PIECE);
  return "text" in its ? readBox(its.text) : null;
}
/** The name of somebody on the list. It is locked with the key for asking, because everybody who may ask reads it. */
export const openName = async ({ way, name, key }: { way: string; name: string; key: string | undefined }): Promise<string | null> => (key === undefined ? null : opened(name, key, placeOfName(way)));

/* ---------- writing lines ---------- */

/** Of what lies in the box of whoever writes this line, so much as this one needs. Somebody who doesn't look after the list opens only the cards of what they have made themselves. */
async function boxFor(its: WayIn, { map, ask, list, owner, half }: Box, whose: Whose | null): Promise<Box> {
  const invitation = its.kind === "invitation" ? its : null;
  const isPlace = invitation !== null || isSomebody(its);
  const manages = (its.may & MAY.manage) !== 0;
  return {
    map,
    ask: its.may & MAY.ask ? ask : {},
    ...(manages ? { list, owner } : { list: null, owner: null }),
    cards: isPlace && !manages && list ? await opensCards(list, invitation?.place ?? its.way) : null,
    half: isPlace ? half : null, // with it they leave something for whoever looks after the list: with their yes, with every other key, with every window and every browser
    name: isTheirOwn(its) ? whose?.name || null : its.kind === "person" || invitation ? its.name : null, // in a window of theirs somebody asks under their own name, too
    letter: invitation && { called: invitation.called, from: invitation.from },
  };
}

/** The open half with which something is locked for whoever looks after the list. */
const halfOf = async ({ half, list }: Box): Promise<string | null> => half ?? (list && (await forAnswers(list)).open);

/** To whom a window or a browser belongs: the name under which they stand on the list, which the owner hasn't got, and the secret that those know who lock something for them. */
type Whose = { name: string; knows: string };
const NOT_YET = "You can do that as soon as whoever looks after the list of this map has done something there once more. You are new on it, and until then you can read what you may read, and ask.";

/** With what the card of this one is locked. The one of a window or a browser is only for whoever looks after the list, and only its person can have left it there. */
async function locksCard({ kind, by }: WayIn, keys: Box, whose: Whose | null): Promise<Locks | null> {
  if (!isTheirOwn({ kind })) return keys.list ? (isSomebody({ kind }) ? opensTheirCards(keys.list) : opensCards(keys.list, by)) : keys.cards;
  const half = await halfOf(keys);
  return half && whose && { open: half, knows: await saysItsMine(whose.knows) };
}

/** Writes one line, for the key with this number. A window and a browser need to know whose they are. */
export async function lineOf(address: string, its: WayIn, keys: Box, nth: number, whose: Whose | null = null): Promise<Line> {
  const { way, kind, by, may, until } = its;
  const shows = "secret" in its ? await madeOf(its.secret) : null;
  const key = await locksCard(its, keys, whose);
  if (key === null) throw new Error(NOT_YET);
  const hasName = (kind === "person" || kind === "invitation") && (may & MAY.ask) !== 0 && its.name !== "";
  const [box, card, proof, name] = await Promise.all([
    lock(textOfBox(await boxFor(its, keys, whose)), "open" in its ? { open: its.open, knows: its.knows } : shows!.opens, placeOfBox(address, way, nth), A_PIECE),
    lock(textOfCard(its), key, placeOfCard(address, way), A_PIECE),
    shows ? versionOf(utf8(shows.proof)) : its.proof,
    hasName ? lock(its.name, keys.ask[nth]!, placeOfName(way), A_PIECE) : null,
  ]);
  const belongs = isTheirOwn(its) || kind === "invitation" ? by : way;
  return { way, kind, belongs, by, proof, may, until, box: inBase64(box), card: inBase64(card), ...(kind === "invitation" && its.place && { place: its.place }), ...(name && { name: inBase64(name) }), ...(its.guard && { guard: its.guard }) };
}
export async function linesOf(address: string, ways: readonly WayIn[], keys: Box, nth: number): Promise<Line[]> {
  const people = new Map(ways.flatMap((its) => ("open" in its && isSomebody(its) ? [[its.way, { name: its.kind === "person" ? its.name : "", knows: its.knows }] as const] : [])));
  return Promise.all(ways.map((its) => lineOf(address, its, keys, nth, people.get(its.by))));
}

type New = { by: string; may: number; until: number | null; name: string; day: string; secret: string };
export const aLink = (its: New): WayIn => ({ ...its, kind: "link", way: byChance(KEY), proof: "", questions: 0 });
export const anInvitation = (its: New & { from: string; called: string; place: string | null }): WayIn => ({ ...its, kind: "invitation", way: byChance(KEY), proof: "", questions: 0 });
/** A window in which somebody opens the map from their own list. Its secret goes only to their browser, and stands nowhere. And a browser that they have connected, which is good for longer. */
async function theirOwn(kind: "window" | "browser", { secret, ...its }: Omit<New, "name">): Promise<WayIn> {
  const { proof, open, opens: { knows } } = await itsOwn(secret);
  return { ...its, kind, name: "", way: byChance(KEY), open, knows, proof: await versionOf(utf8(proof)), questions: 0 };
}
export const aWindow = (its: Omit<New, "name">): Promise<WayIn> => theirOwn("window", its);
export const aBrowser = (its: Omit<New, "name">): Promise<WayIn> => theirOwn("browser", its);
/** The first list of a map: whoever sends it, and the usual link to read, with this secret. */
export async function firstWays(day: string, secret: string, { proof, open, opens: { knows }, guard }: Own): Promise<WayIn[]> {
  const way = byChance(KEY);
  const its = { until: null, name: "", day, by: way };
  return [{ ...its, kind: "owner", may: ALL, open, knows, way, proof: await versionOf(utf8(proof)), questions: 0, ...(guard && { guard: guard.guard }) }, aLink({ ...its, may: MAY.read, secret })];
}
/** The hub says what still holds, too, and nobody has to believe it. */
export const stillHolds = ({ until }: WayIn, today: number): boolean => until === null || until >= today;

/** Three keys by chance, with one number: every new key of a map brings them all. "older" are the ones for asking that something is still locked with, and "owner" is the line of the owner. */
export async function newKeys(nth: number, older: Record<string, string>, owner: string): Promise<Box> {
  const list = byChance(KEY);
  return { map: byChance(KEY), ask: { ...older, [nth]: byChance(KEY) }, list, owner, cards: null, half: (await forAnswers(list)).open, name: null, letter: null };
}

/* ---------- saying yes ---------- */

/** What somebody has in their hands who has got an invitation: what lies in its box, and the secret. */
export type Invited = { box: Box; secret: string };

/**
 * The box that somebody makes for themselves when they say yes, and what they leave for whoever looks after the list. "before" is what lies in their box, when
 * they are on the list already with the same key, and "to" is their line from now on.
 */
export async function saysTheirYes(address: string, nth: number, { box, secret }: Invited, { to, before, own, day }: { to: string; before: Box | null; own: Own; day: string }): Promise<{ proof: string; box: string; answer: string; guard?: string | undefined }> {
  const { proof, open, opens: { knows }, guard } = own;
  const its: Box = before ? { ...box, ask: { ...before.ask, ...box.ask }, list: before.list ?? box.list, owner: before.owner ?? box.owner, cards: before.cards, name: before.name } : box;
  const answer: Answer = { proof: await versionOf(utf8(proof)), open, knows, day };
  return {
    proof: answer.proof,
    box: inBase64(await lock(textOfBox({ ...its, letter: null }), { open, knows }, placeOfBox(address, to, nth), A_PIECE)),
    answer: inBase64(await lock(JSON.stringify(answer), { open: box.half!, knows: await saysYes(secret) }, placeOfAnswer(address, to, nth), A_PIECE)),
    guard: guard?.guard,
  };
}

/**
 * Somebody gives their own place another key. What lies in their box stays, and is locked for the new one. For whoever looks after the list they leave with
 * what others lock it from now on. That is locked with what stood on their card until then, so nobody else can have left it.
 */
export async function saysTheirKey(address: string, nth: number, { way, box }: { way: string; box: Box }, from: Own, to: Own, day: string): Promise<{ proof: string; box: string; answer: string; guard?: string | undefined }> {
  const { proof, open, opens: { knows }, guard } = to;
  const half = await halfOf(box);
  if (!half) throw new Error(NOT_YET);
  const answer: Answer = { proof: await versionOf(utf8(proof)), open, knows, day };
  return {
    proof: answer.proof,
    box: inBase64(await lock(textOfBox(box), { open, knows }, placeOfBox(address, way, nth), A_PIECE)),
    answer: inBase64(await lock(JSON.stringify(answer), { open: half, knows: await saysAnotherKey(from.opens.knows) }, placeOfKey(address, way, nth), A_PIECE)),
    guard: guard?.guard,
  };
}

/* ---------- opening a list ---------- */

/**
 * What somebody sees of the list who comes with their own key. Whoever looks after it sees all of it, and everybody else their own line and what they have
 * made. "me" is their own line, as the hub has it. "unread" are the names of people whose yes can't be opened, or whose other key, so they aren't on
 * the list any more.
 */
export type Opened = { keys: Box; ways: WayIn[]; me: { way: string; kind: Listed["kind"]; may: number }; unread: string[] };

const sooner = (a: number | null, b: number | null) => (a === null || b === null ? (a ?? b) : Math.min(a, b));

/** Null: their own box doesn't open. A line whose card doesn't open is none that an app has written, so nobody comes in there with a new key. */
export async function openList(address: string, { lock: nth, ways }: { lock: number; ways: readonly Listed[] }, own: Own): Promise<Opened | null> {
  const proof = await versionOf(utf8(own.proof));
  const mine = ways.find((line) => line.proof === proof);
  const box = mine && (await openBox(address, mine.way, nth, fromBase64(mine.box), own.opens));
  const manages = mine !== undefined && (mine.may & MAY.manage) !== 0;
  if (!box || (manages && !box.list)) return null;
  const keys: Box = manages ? box : { ...box, list: null, owner: null }; // whoever can't look after the list any more gets only a part of it, whatever still lies in their box
  const { list, owner } = keys;
  const cardAt = async (way: string, card: string, key: string | null) => readCard((key && (await opened(card, key, placeOfCard(address, way)))) || "");
  const theirKey = list && (await opensTheirCards(list));
  const answers = list && (await forAnswers(list)).closed; // it opens what others have left for whoever looks after the list
  const cardsOf = async (by: string) => (list ? opensCards(list, by) : keys.cards);
  const all = new Map<string, WayIn>();
  const put = (line: Listed, card: Card) => {
    const { way, by, proof: shown, questions, takes, guard } = line;
    all.set(way, { ...card, may: card.kind === "owner" ? ALL : card.may & line.may, until: sooner(card.until, line.until), way, by, proof: shown, questions, ...(takes && { takes }), ...(guard && { guard }) });
  };
  /** With what the box of somebody is locked from now on, who has given their place another key, once or several times. Null: nobody can read that. */
  async function whatLocks({ way, moved, proof: shown }: Listed, first: { open: string; knows: string; proof: string }): Promise<typeof first | null> {
    let its = first;
    for (const answer of moved ?? []) {
      const says = readAnswer((await opened(answer, { closed: answers!, knows: await saysAnotherKey(its.knows) }, placeOfKey(address, way, nth))) ?? "");
      if (!says) return null;
      its = says;
    }
    return its.proof === shown ? its : null;
  }
  /** Whoever has made an invitation can't give more than they may themselves, and what is strong only the owner gives. When they have gone since, the hub has looked at the first. */
  const given = (by: string) => (by === owner ? ALL : (all.get(by)?.may ?? ALL) & ~STRONG);

  const unread: string[] = [];
  for (const line of ways) {
    if (isSomebody(line) && !line.answer && theirKey) {
      const card = await cardAt(line.way, line.card, theirKey);
      if (!card || card.kind !== line.kind || !("open" in card) || (card.kind === "owner") !== (line.way === owner)) continue;
      const locks = line.moved ? await whatLocks(line, { open: card.open, knows: card.knows, proof: "" }) : card;
      if (!locks && card.kind === "owner") return null; // nobody goes on with a list without its owner
      if (!locks) {
        unread.push(card.name);
        continue;
      }
      put(line, { ...card, open: locks.open, knows: locks.knows });
      if (line.moved) all.set(line.way, { ...all.get(line.way)!, hasMoved: true });
    } else if (isSomebody(line) && !theirKey) {
      const name = line.name && line.nameLock !== null ? await openName({ way: line.way, name: line.name, key: keys.ask[line.nameLock] }) : null;
      put(line, { kind: "person", may: line.may, until: line.until, name: name ?? "", day: "", open: "", knows: "" });
    }
  }
  for (const line of ways.filter((its) => !isSomebody(its) && !isTheirOwn(its))) {
    const card = await cardAt(line.way, line.card, await cardsOf(line.by));
    if (card?.kind === line.kind) put(line, card.kind === "invitation" && list ? { ...card, may: card.may & given(line.by) } : card);
  }

  /* Who has said yes since. One of them can have let in the next one already, so whoever was let in by somebody who is new comes after them */
  let left = list ? ways.filter((line) => isSomebody(line) && line.answer) : [];
  const madeBy = (line: Listed) => line.used?.by ?? line.by;
  while (left.length) {
    const next = left.filter((line) => !left.some(({ way }) => way !== line.way && way === madeBy(line)));
    for (const line of next.length ? next : left) {
      const { way, used, answer } = line;
      const card = await cardAt(used?.way ?? way, used?.card ?? line.card, await cardsOf(madeBy(line)));
      const before = used && (await cardAt(way, line.card, theirKey));
      const says = card?.kind === "invitation" ? readAnswer((await opened(answer!, { closed: answers!, knows: await saysYes(card.secret) }, placeOfAnswer(address, way, nth))) ?? "") : null;
      const isTheirPlace = card?.kind === "invitation" && card.place !== null;
      const canBe = before?.kind === (used ? "person" : undefined) && (!isTheirPlace || (card.place === way && (all.get(madeBy(line))?.may ?? 0) & MAY.manage));
      const locks = says && (await whatLocks(line, says));
      if (card?.kind !== "invitation" || !says || !locks || !canBe) {
        unread.push(before?.name ?? card?.name ?? "");
        continue;
      }
      const gets = card.may & given(madeBy(line));
      put(line, { kind: "person", may: before && !isTheirPlace ? before.may | gets : gets, until: before?.until ?? null, name: before?.name ?? card.name, day: before?.day ?? says.day, open: locks.open, knows: locks.knows });
      all.set(way, { ...all.get(way)!, isNew: true });
    }
    left = next.length ? left.filter((line) => !next.includes(line)) : [];
  }

  /* Their windows and browsers at the end, because what opens those cards belongs to their people */
  for (const line of answers ? ways.filter(isTheirOwn) : []) {
    const whose = all.get(line.by);
    const card = whose && "knows" in whose ? readCard((await opened(line.card, { closed: answers!, knows: await saysItsMine(whose.knows) }, placeOfCard(address, line.way))) ?? "") : null;
    if (card && isTheirOwn(card) && card.kind === line.kind) put(line, card);
  }
  return { keys, ways: ways.flatMap(({ way }) => all.get(way) ?? []), me: { way: mine.way, kind: mine.kind, may: mine.may }, unread };
}
