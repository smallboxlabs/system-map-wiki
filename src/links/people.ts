// The people on the list of a map: who lets in whom, what each of them may do, who goes, and to whom the map belongs. Whoever looks after the list writes it, and
// everybody else can only add something and end what is theirs.

import { type Hub, type Login, sayYes, whatIsOffered, whoGetsIn } from "./hub.ts";
import { madeOf, ownAt } from "./keys.ts";
import { byChance, fromBase64, OWN } from "./letters.ts";
import type { Link } from "./link.ts";
import { NO_MAP } from "./lock.ts";
import { addWay, type At, changeList, inOrder, type Keys, looksAfterIt, type Memory, type State, today } from "./one-map.ts";
import { ALL, ASKING, type Box, MAY, STRONG, whatTheyCan, withAllOfIt } from "./packets.ts";
import { ANOTHER_OWNER, signedWith, signerOf } from "./spare.ts";
import { anInvitation, openBox, openList, saysTheirYes, type WayIn } from "./ways.ts";

/** Somebody on the list, or an invitation to which nobody has said yes yet. "by" is who has let them in. "until" is the last day, in days since 1970. */
export type Somebody = {
  way: string;
  is: "owner" | "person" | "invitation";
  name: string;
  may: number;
  until: number | null;
  day: string;
  by: string;
  questions: number;
  isMe: boolean;
  /** Their key lies in a browser, so they read and ask, and nobody can give them more there. */
  isInABrowser?: true;
  /** The owner wants to give them the map: "asked", or "yes", when they have said that they take it. */
  takesIt?: "asked" | "yes";
  /** The secret of an invitation that is still open. */
  secret?: string;
};

export const isOnIt = (its: WayIn): its is WayIn & { kind: Somebody["is"] } => its.kind === "owner" || its.kind === "person" || its.kind === "invitation";

/** Everybody whom this one sees there, in the order in which they came. */
export const peopleOf = ({ ways, me }: State): Somebody[] =>
  ways.filter(isOnIt).map((its) => ({
    way: its.way, is: its.kind, name: its.name, may: its.may, until: its.until, day: its.day, by: its.by, questions: its.questions, isMe: its.way === me.way,
    ...("isInABrowser" in its && { isInABrowser: true as const }),
    ...(its.kind === "person" && its.may & MAY.own && { takesIt: its.takes ? "yes" : "asked" }),
    ...("secret" in its && { secret: its.secret }),
  }));

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const A_WEEK = 7;
const ONLY_THE_OWNER = "Only whoever the map belongs to can let somebody invite others, look after the list, or take the map back.";
const cannotGive = ({ me }: State, may: number) => (me.kind !== "owner" && may & (STRONG | MAY.own) ? ONLY_THE_OWNER : may & ~me.may ? "Nobody can allow others what they may not do themselves." : "");

/** Whom somebody lets in. "place" is the line of a person who has lost their key: they get their own place back with a new one, and keep their name. */
export type Invites = { name: string; may: number; from: string; called: string; day: string; place: string | null };

/** Makes an invitation, and gives its secret. It works once, and for a week. Null: this hub has no such map, or it knows no lists. */
export async function invite(at: At, memory: Memory, { name, may: some, ...its }: Invites): Promise<string | null> {
  const [state, may] = [await inOrder(at, memory), withAllOfIt(some)];
  if (!state) return null;
  if (!(state.me.may & MAY.invite)) throw new Error("You can't invite anybody to this map. Whoever looks after its list can, and only the owner can allow it to you.");
  if (peopleOf(state).some((one) => same(one.name, name) && one.way !== its.place)) throw new Error(`There is a ${name} on this list already. Nobody could tell the two apart, so take another name.`);
  const why = cannotGive(state, may);
  if (why) throw new Error(why);
  const secret = byChance(OWN);
  await addWay(at, memory, state, anInvitation({ ...its, name, may, by: state.me.way, until: today() + A_WEEK, secret }));
  return secret;
}

const theLine = ({ ways }: State, way: string) => {
  const its = ways.find((one) => one.way === way);
  if (its?.kind !== "person") throw new Error("They aren't on the list of this map any more.");
  return its;
};
/** The page in their browser comes from the hub, so nobody gives the key there more than that. */
const notInABrowser = ({ name, ...its }: WayIn, may: number) => {
  if ("isInABrowser" in its && may & ~ASKING) throw new Error(`${name} has only a browser, and there nobody can do more than read a map and ask. As soon as they have System Map Wiki on a computer, they type this there: npx system-map-wiki me. They let it in with their spare key, and then you can do this.`);
};
const notYours = (state: State) => {
  if (!looksAfterIt(state)) throw new Error("Only whoever looks after the list of this map can do that.");
};

/** From now on this person may do this, and nothing else. The map gets a new key, so nobody keeps one that they shouldn't have. */
export const change = (at: At, memory: Memory, way: string, some: number): Promise<State | null> =>
  changeList(at, memory, (state) => {
    const may = withAllOfIt(some);
    notYours(state);
    const its = theLine(state, way);
    const why = cannotGive(state, may & ~its.may);
    if (why) throw new Error(why);
    notInABrowser(its, may);
    return state.ways.map((one) => (one.way === way ? { ...one, may } : one));
  });

/**
 * The map gets another owner, in three steps: the owner offers it, the other one says that they take it, and then the owner gives it to them. This does the
 * first one, or the third one when the second is done. "name" is the one under which whoever gives it stands on the list from then on. The third one needs
 * the spare key, when there is one. Otherwise whoever has found their computer could keep the map for good.
 */
export async function giveTo(at: At, memory: Memory, way: string, name: string, spare?: string): Promise<"offered" | "given" | "needs it"> {
  let is: "offered" | "given" = "offered";
  const { address, own: { guard } } = at;
  const state = guard && !spare ? await inOrder(at, memory) : null;
  if (state?.me.kind === "owner" && theLine(state, way).takes) return "needs it";
  const signed = async ({ me, changes }: State) => (is === "given" && guard && spare ? { open: await signerOf(spare), salt: guard.salt, sign: await signedWith(spare, ANOTHER_OWNER, [address, me.way, way, changes]) } : undefined);
  await changeList(at, memory, (state) => {
    if (state.me.kind !== "owner") throw new Error("Only whoever the map belongs to can give it to somebody else.");
    if (peopleOf(state).some((one) => same(one.name, name) && !one.isMe)) throw new Error(`There is a ${name} on this list already, and you would stand there with the same name. Take another one for yourself.`);
    const to = theLine(state, way);
    notInABrowser(to, MAY.own);
    is = to.takes ? "given" : "offered";
    return state.ways.map((one): WayIn => {
      if (is === "offered") return one.kind === "person" ? { ...one, may: one.way === way ? one.may | MAY.own : one.may & ~MAY.own } : one;
      if (one.way === way && one.kind === "person") return { ...one, kind: "owner", may: ALL, until: null };
      return one.kind === "owner" ? { ...one, kind: "person", name, may: ALL & ~MAY.own } : one;
    });
  }, { signs: signed });
  return is;
}

/** From now on everybody but the owner also has to sign in there before the map opens, and with null nobody has to. Null: this hub knows no lists. */
export const askForLogin = (at: At, memory: Memory, login: Login | null): Promise<State | null> =>
  changeList(at, memory, ({ me, ways }) => {
    if (me.kind !== "owner") throw new Error("Only whoever the map belongs to can say for which login it asks.");
    return ways;
  }, { login });

/* ---------- with an invitation in one's hands ---------- */

/** What an invitation says. "may" is what somebody will be able to do, and "isTheirPlace" says that they are on the list already, and get a new key for their place. "signIn": the map asks for the login of a company, and this is the server where they sign in. */
export type Invitation = { called: string; from: string; name: string; may: number; until: number | null; isTheirPlace: boolean; signIn: string | null };

/** The same for people. Whoever shows it cleans the three names first, because somebody else has typed them. */
export function invitationInWords({ called, from, name, may, isTheirPlace, signIn }: Invitation): string {
  const [last, ...others] = whatTheyCan(may).toReversed();
  const can = `can ${others.length ? `${others.toReversed().join(", ")} and ` : ""}${last}`;
  const login = signIn ? ` The map also asks for the login of a company. So before it opens, you sign in at ${signIn}, in a browser.` : "";
  return (isTheirPlace
    ? `${from} gives you a new key for your place at the map "${called}". You stand there as "${name}", and ${can}. Your old key opens nothing there from then on.`
    : `${from} invites you to the map "${called}", as "${name}". Then you ${can}, and nobody else there can use that name.`) + login;
}

const OPENS_NOTHING = "This invitation opens nothing any more. It was good for a week, or whoever has sent it has taken it back, or has gone themselves. Ask them for a new one.";
const CANNOT_LET_IN = "Whoever has sent you this invitation can't let anybody in at this map any more. Ask somebody else there.";
const MOST_TRIES = 5;

async function offered({ address, secret }: Link, hub: Hub): Promise<{ proof: string; lock: number; gets: number; way: string; place: string | null; until: number | null; signIn: string | null; box: Box }> {
  const { proof, opens } = await madeOf(secret);
  const its = await whatIsOffered({ hub, kind: "maps", address }, proof);
  if (!its) throw new Error(OPENS_NOTHING);
  const { lock, gets, line, signIn } = its;
  const box = await openBox(address, line.way, lock, fromBase64(line.box), opens);
  if (!box?.letter || !box.half) throw new Error(NO_MAP);
  if (!gets) throw new Error(CANNOT_LET_IN);
  return { proof, lock, gets, way: line.way, place: line.place ?? null, until: line.until, signIn, box };
}

/** Whoever has got an invitation reads what it is before they say anything. Nobody hears of that. */
export async function readInvitation(link: Link, hub: Hub = { address: link.hub }): Promise<Invitation> {
  const { gets, place, until, signIn, box } = await offered(link, hub);
  return { ...box.letter!, name: box.name ?? "", may: gets, until, isTheirPlace: place !== null, signIn };
}

/**
 * Says yes, with their own key. From now on that one opens the map for them, and the invitation nothing. It gives the name under which they stand on the list.
 * A key in a browser takes only reading and asking, whatever the invitation allows.
 */
export async function sayYesTo(link: Link, hub: Hub, { own, signer, next }: Keys, day: string): Promise<{ called: string; name: string; may: number }> {
  const { address, secret } = link;
  const [me, place] = [await ownAt(own, hub.address, address, signer, next), { hub, kind: "maps", address } as const];
  const most = me.isInABrowser ? ASKING : ALL;
  for (let round = 0; round < MOST_TRIES; round++) {
    const its = await offered(link, hub);
    const there = its.place === null ? await whoGetsIn(place, me.proof) : null; // are they on the list already?
    const mine = there && (await openList(address, there, me));
    const { lock, box } = its;
    const yes = await saysTheirYes(address, lock, { box, secret }, { to: its.place ?? mine?.me.way ?? its.way, before: mine && there!.lock === lock ? mine.keys : null, own: me, day, may: its.gets & most });
    const said = await sayYes(place, its.proof, { ...yes, lock, may: most });
    if (said) return { called: box.letter!.called, name: mine?.keys.name ?? box.name ?? "", may: said.may };
  }
  throw new Error("Somebody is changing who gets in at this map right now. Try it again in a moment.");
}
