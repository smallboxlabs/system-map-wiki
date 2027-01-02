// Who gets in at a map, as the app of whoever looks after its list keeps it. Each way in has a line in the hub: in its box lie the keys for whoever comes
// that way, and on its card stands what it is. The hub can open neither. What somebody may do, and until when, both have to say: the hub, which lets people
// in, and the card, which the hub can't write. So the hub gives nobody a right by itself, and nobody gets more by writing more onto a card.

import type { Line, Listed } from "./hub.ts";
import { forAnswers, type Guards, itsOwn, madeOf, opensCards, opensTheirCards, type Own, saysAnotherKey, saysItsMine, saysYes } from "./keys.ts";
import { byChance, fromBase64, inBase64, KEY } from "./letters.ts";
import { A_PIECE, canLockFor, lock, type Locks, type Opens, unlock, utf8, versionOf } from "./lock.ts";
import { ALL, type Answer, ASKING, type Box, type Card, LONGEST_FOR_ONE, MAY, readAnswer, readBox, readCard, STRONG, textOfAnswer, textOfBox, textOfCard, thatHolds, upTo } from "./packets.ts";

/**
 * "way" is its name, by chance. "by" is the way in of whoever has made it or let this one in. "proof" is the hash of what a person shows, and "questions" says
 * how many came by it and are still there. "isNew": this person has said yes, and nobody who looks after the list has taken it in yet. "offered": the invitation
 * allowed this, and they have taken less. "hasMoved": they have given their place another key. "takes": they want to be the owner. With a "guard" only their spare key puts another key there.
 */
export type WayIn = Card & Partial<Guards> & { way: string; by: string; proof: string; questions: number; isNew?: true; offered?: number; hasMoved?: true; takes?: true };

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
export async function openName({ way, name, key }: { way: string; name: string; key: string | undefined }): Promise<string | null> {
  const its = key === undefined ? null : await opened(name, key, placeOfName(way));
  return its && upTo(its, LONGEST_FOR_ONE); // whoever has invited them has locked it, and can have written more
}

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
  return { way, kind, belongs, by, proof, may, until, box: inBase64(box), card: inBase64(card), ...(kind === "invitation" && its.place && { place: its.place }), ...(name && { name: inBase64(name) }), ...(its.guard && { guard: its.guard, ...(its.waits && { waits: its.waits, counts: its.counts }) }) };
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
  return [{ ...its, kind: "owner", may: ALL, open, knows, way, proof: await versionOf(utf8(proof)), questions: 0, ...guard?.puts }, aLink({ ...its, may: MAY.read, secret })];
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

/** What somebody leaves for whoever looks after the list, when their place gets this key. */
const answerOf = async ({ proof, open, opens: { knows }, isInABrowser }: Own, day: string): Promise<Answer> => ({ proof: await versionOf(utf8(proof)), open, knows, day, ...(isInABrowser && { isInABrowser }) });

/**
 * The box that somebody makes for themselves when they say yes, and what they leave for whoever looks after the list. "before" is what lies in their box, when
 * they are on the list already with the same key, "to" is their line from now on, and "may" is what they take of the invitation. What opens more stays out.
 */
export async function saysTheirYes(address: string, nth: number, { box, secret }: Invited, { to, before, own, day, may }: { to: string; before: Box | null; own: Own; day: string; may: number }): Promise<{ shows: string; box: string; answer: string } & Partial<Guards>> {
  const taken: Box = { ...box, ask: may & MAY.ask ? box.ask : {}, ...(!(may & MAY.manage) && box.list && { list: null, owner: null, cards: await opensCards(box.list, to) }) };
  const its: Box = before ? { ...taken, ask: { ...before.ask, ...taken.ask }, list: before.list ?? taken.list, owner: before.owner ?? taken.owner, cards: before.cards, name: before.name } : taken;
  const answer = await answerOf(own, day);
  return {
    shows: own.proof,
    box: inBase64(await lock(textOfBox({ ...its, letter: null }), answer, placeOfBox(address, to, nth), A_PIECE)),
    answer: inBase64(await lock(textOfAnswer(answer), { open: box.half!, knows: await saysYes(secret) }, placeOfAnswer(address, to, nth), A_PIECE)),
    ...own.guard?.puts,
  };
}

/**
 * Somebody gives their own place another key. What lies in their box stays, and is locked for the new one. For whoever looks after the list they leave with
 * what others lock it from now on. That is locked with what stood on their card until then, so nobody else can have left it. When nobody can read what lay there, the
 * old key goes out all the same: then nothing lies there, and nobody can read what they leave. So whoever looks after the list hears that, and invites them again.
 */
export async function saysTheirKey(address: string, nth: number, { way, box }: { way: string; box: Box | null }, from: Own, to: Own, day: string): Promise<{ proof: string; box: string; answer: string; guard?: string | undefined }> {
  const [answer, half] = [await answerOf(to, day), box && (await halfOf(box))];
  return {
    proof: answer.proof,
    box: inBase64(await lock(box ? textOfBox(box) : "", answer, placeOfBox(address, way, nth), A_PIECE)),
    answer: inBase64(await lock(textOfAnswer(answer), { open: half ?? to.open, knows: await saysAnotherKey(from.opens.knows) }, placeOfKey(address, way, nth), A_PIECE)),
    guard: to.guard?.puts.guard, // another one that waits is over with that
  };
}

/* ---------- opening a list ---------- */

/**
 * What somebody sees of the list who comes with their own key. Whoever looks after it sees all of it, and everybody else their own line and what they have
 * made. "me" is their own line, as the hub has it, but for the owner. "unread" are the names of people whose yes can't be opened, or whose other key, so they aren't on
 * the list any more.
 */
export type Opened = { keys: Box; ways: WayIn[]; me: { way: string; kind: Listed["kind"]; may: number }; unread: string[] };

const sooner = (a: number | null, b: number | null) => (a === null || b === null ? (a ?? b) : Math.min(a, b));

/** With what somebody's box is locked, and with which proof they come: it stands on their card, or in what they have left there. */
type Locking = Omit<Answer, "day">;
/** The card of the owner, or of a person. */
type Place = Extract<Card, { open: string }>;
const isPlace = (its: Card): its is Place => "open" in its;
/** What somebody gives with an invitation is never more than they may do themselves, and what is strong only the owner gives. Whoever can't invite anybody any more gives nothing. */
export const canBring = ({ kind, may }: Pick<WayIn, "kind" | "may">): number => (kind === "owner" ? ALL : may & MAY.invite ? may & ~STRONG : 0);

/** What the owner is, when nobody can read their card. What lies in their box says who it is. */
const OWNER = { kind: "owner", may: ALL, until: null, name: "", day: "", open: "", knows: "" } as const;

/**
 * Null: their own box doesn't open. A line whose card doesn't open is none that an app has written, so nobody comes in there with a new key. What lies at their own
 * place is locked with what comes from their own key, whatever the hub shows for it.
 */
export async function openList(address: string, { lock: nth, ways }: { lock: number; ways: readonly Listed[] }, own: Own): Promise<Opened | null> {
  const proof = await versionOf(utf8(own.proof));
  const mine = ways.find((line) => line.proof === proof);
  const box = mine && (await openBox(address, mine.way, nth, fromBase64(mine.box), own.opens));
  const isTheirs = mine !== undefined && box?.owner === mine.way; // that is locked in their box, and the hub can't say anything else
  const manages = mine !== undefined && (isTheirs || (mine.may & MAY.manage) !== 0);
  if (!box || (manages && !box.list) || (mine.kind === "owner" && !isTheirs)) return null; // such a box comes from nobody who looks after the list
  const keys: Box = manages ? box : { ...box, list: null, owner: null }; // whoever can't look after the list any more gets only a part of it, whatever still lies in their box
  const { list, owner } = keys;
  const cardAt = async (way: string, card: string, key: string | null) => readCard((key && (await opened(card, key, placeOfCard(address, way)))) || "");
  const theirKey = list && (await opensTheirCards(list));
  const answers = list && (await forAnswers(list)).closed; // it opens what others have left for whoever looks after the list
  const cardsOf = async (by: string) => (list ? opensCards(list, by) : keys.cards);
  const all = new Map<string, WayIn>();
  /**
   * Nobody is on the list by what no app would write. Others have written most of these cards, and the hub can't see what stands there. But it keeps a list only
   * as a whole, so one of them could keep whoever looks after it from doing anything at all. False: this one isn't on it.
   */
  async function put(line: Listed, card: Card): Promise<boolean> {
    const { way, by, proof: shown, questions, takes, guard, place = null } = line;
    const both = card.may & line.may & ("isInABrowser" in card ? ASKING : ALL); // whatever stands on the card, and whatever the hub says
    const may = card.kind === "owner" ? ALL : card.kind === "person" || card.kind === "invitation" ? thatHolds(both) : both & MAY.read && both;
    const comesWith = "secret" in card ? await versionOf(utf8((await madeOf(card.secret)).proof)) : (card.proof ?? shown);
    const isThisLine = comesWith === shown && (card.kind === "invitation" ? card.place === place : card.kind === "link" || !theirKey || (await canLockFor(card.open)));
    if (!may || !isThisLine) return false;
    all.set(way, { ...card, may, until: card.kind === "owner" ? null : sooner(card.until, line.until), way, by, proof: shown, questions, ...(takes && { takes }), ...(guard && { guard }) });
    return true;
  }
  let inTurn: string[] = []; // whom it reads right now
  /** What this one can give to others right now. Whoever is being read gives nothing yet. When somebody has gone since, or nobody can read who comes there, the hub has looked at it for the last time. */
  const given = (by: string) => (by === owner ? ALL : all.has(by) ? canBring(all.get(by)!) : inTurn.includes(by) ? 0 : ALL & ~STRONG);
  const answerIn = async (answer: string, knows: string, where: string) => readAnswer((await opened(answer, { closed: answers!, knows }, where)) ?? "");
  const lockedFor = ({ isInABrowser: _, ...its }: Place, { open, knows, proof, isInABrowser }: Locking): Place => ({ ...its, open, knows, proof, ...(isInABrowser && { isInABrowser }) });
  const ownLocks: Locking = { proof, open: own.open, knows: own.opens.knows, ...(own.isInABrowser && { isInABrowser: true }) };

  /**
   * What the place of somebody is by now, after everything that they have left there since the list was written. "card" is what stood there until then, and null
   * when this line was an invitation. The hub can show what it wants. So another key has to come from whoever had the one before, and a yes from somebody
   * who knows that invitation. At a place that was there already it also has to come from the same person, and only they and whoever looks after the list
   * know what "knows" is. Or whoever looks after the list has invited somebody to just this place. A yes that is none of these adds nothing, so nobody loses a
   * place by an invitation that nobody can read. Null: there is no place yet, or nobody can read which key it has got.
   */
  async function asItIsNow({ way, by, card: itsCard, since }: Listed, card: Place | null): Promise<{ name: string; now: Place | null; offered: number; isNew: boolean }> {
    let [now, name, offered, isNew] = [card, card?.name ?? "", 0, false];
    const isMine = way === mine!.way;
    for (const one of since) {
      if ("key" in one) {
        const says = now && (await answerIn(one.key, await saysAnotherKey(now.knows), placeOfKey(address, way, nth)));
        if (!now || (!says && !isMine)) return { name, now: null, offered, isNew };
        now = lockedFor(now, says ?? ownLocks);
        continue;
      }
      const its = one.to ?? { way, by, card: itsCard };
      const invitation = await cardAt(its.way, its.card, await cardsOf(its.by));
      const says = invitation?.kind === "invitation" ? await answerIn(one.yes, await saysYes(invitation.secret), placeOfAnswer(address, way, nth)) : null;
      name ||= invitation?.name ?? "";
      if (invitation?.kind === "invitation" && says && (now === null) === (one.to === undefined)) {
        const gets = invitation.may & given(its.by);
        const isSame = now === null || (now.open === says.open && now.knows === says.knows);
        if (invitation.place === null ? isSame : invitation.place === way && (all.get(its.by)?.may ?? 0) & MAY.manage) {
          const isMore = now !== null && invitation.place === null;
          now = lockedFor(now ? { ...now, may: isMore ? now.may | gets : gets } : { kind: "person", may: gets, until: null, name, day: says.day, open: "", knows: "" }, says);
          [offered, isNew] = [isMore ? offered | gets : gets, true];
        }
      }
      if (!now) return { name, now, offered, isNew };
    }
    return { name, now: now && isMine ? lockedFor(now, ownLocks) : now, offered, isNew };
  }
  const hasSaidYes = ({ since }: Listed) => since.some((its) => "yes" in its);

  const unread = new Map<string, string>();
  /** Puts somebody on the list, as they are by now. Or their name stays with those whom nobody can read. */
  async function takesIn(line: Listed): Promise<void> {
    const its = await cardAt(line.way, line.card, theirKey);
    const isOne = its !== null && isPlace(its) && its.kind === line.kind && (its.kind === "owner") === (line.way === owner);
    const card = isOne ? its : isTheirs && line.way === mine!.way ? OWNER : null;
    if (!card && !hasSaidYes(line)) return;
    const { name, now, offered, isNew } = await asItIsNow(line, card);
    if (!now || !(await put(line, now))) return void unread.set(line.way, name);
    unread.delete(line.way);
    const hasMoved = card?.open !== now.open || card.knows !== now.knows || line.since.some((one) => "key" in one);
    all.set(line.way, { ...all.get(line.way)!, ...(isNew ? { isNew, ...(offered & ~line.may && { offered }) } : hasMoved && { hasMoved }) });
  }

  /** Whoever doesn't look after the list can't open the cards of people. So they know only what the hub says, and the name. */
  async function seesOnly({ name, nameLock, ...line }: Listed): Promise<void> {
    const its = name && nameLock !== null ? await openName({ way: line.way, name, key: keys.ask[nameLock] }) : null;
    await put({ ...line, nameLock }, { kind: "person", may: line.may, until: line.until, name: its ?? "", day: "", open: "", knows: "" });
  }

  const people = ways.filter(isSomebody);
  for (const line of people.filter((its) => !theirKey || !hasSaidYes(its))) await (theirKey ? takesIn(line) : seesOnly(line));

  /*
   * Who has said yes since. One of them can have let in another one already, so that one comes after them. When two have invited each other, nobody is the first.
   * Then all of them are read again until nobody can do more by it, and so each right comes from somebody who has it.
   */
  const madeBy = ({ since, by }: Listed) => since.flatMap((its) => ("yes" in its ? [its.to?.by ?? by] : []));
  for (let left = theirKey ? people.filter(hasSaidYes) : []; left.length; ) {
    const next = left.filter((line) => !left.some(({ way }) => way !== line.way && madeBy(line).includes(way)));
    const these = next.length ? next : left;
    inTurn = these.map(({ way }) => way);
    const rights = () => inTurn.map((way) => all.get(way)?.may ?? 0).join();
    let before: string;
    do {
      before = rights();
      for (const line of these) await takesIn(line);
    } while (!next.length && rights() !== before);
    left = left.filter((line) => !these.includes(line));
  }
  if (owner && unread.has(owner)) return null; // nobody goes on with a list without its owner

  for (const line of ways.filter((its) => !isSomebody(its) && !isTheirOwn(its))) {
    const card = await cardAt(line.way, line.card, await cardsOf(line.by));
    if (card?.kind === line.kind) await put(line, card.kind === "invitation" && list ? { ...card, may: all.has(line.by) ? card.may & given(line.by) : 0 } : card);
  }

  /* Their windows and browsers at the end, because what opens those cards belongs to their people */
  for (const line of answers ? ways.filter(isTheirOwn) : []) {
    const whose = all.get(line.by);
    const card = whose && "knows" in whose ? readCard((await opened(line.card, { closed: answers!, knows: await saysItsMine(whose.knows) }, placeOfCard(address, line.way))) ?? "") : null;
    if (card && isTheirOwn(card) && card.kind === line.kind) await put(line, card);
  }
  return { keys, ways: ways.flatMap(({ way }) => all.get(way) ?? []), me: { way: mine.way, kind: isTheirs ? "owner" : mine.kind, may: isTheirs ? ALL : mine.may }, unread: [...unread.values()] };
}
