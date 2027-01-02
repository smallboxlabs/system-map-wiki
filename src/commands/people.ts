// The people on the list of a map. Each of them has a key of their own, and a name that nobody else can use there: who they are, inviting somebody, what each of
// them can do, who goes, to whom the map belongs, and whether they also sign in at the login of their company. An invitation lets in whoever opens it first, so it is said only where somebody asks for one.

import { dayInWords, inARow, nameIn } from "../core/index.ts";
import { keyFileIn } from "../files/index.ts";
import { ALL, ASKING, comesBackTo, type Found, HUB, type Invitation, invitationInWords, type Link, type Login, LONGEST_FOR_ONE, MAY, type People, readInvitation, RIGHTS_IN_WORDS, rightsFrom, rightsInWords, textOfNewKey, whatTheyCan } from "../links/index.ts";
import { type Around, isAgreed, short, some } from "./around.ts";
import { alsoInside, openBoxesAt, stillInside } from "./boxes.ts";
import { copied, dayOf, openOne } from "./its-links.ts";
import { firstKeyHere, withTheSpareKey, WRITE_IT_DOWN } from "./me.ts";
import { hostOf, NOTHING_YET, oneOf, oneThatOpens, responsibleIn, sentOn, type Them, whoSends } from "./links.ts";
import { andNews, asTyped, newsOf, whatTheyKnow } from "./news.ts";

type Somebody = People["all"][number];
type There = { me: Them; one: Found; but: string; on: People; /** What they type to say this map again. */ how: string };

const USUALLY = MAY.read | MAY.ask;

/** One of their maps with its list, or one at which somebody has let them in. Null, when there is no list, and then they have read why. */
async function listOf(around: Around, name: string): Promise<There | null> {
  const its = await oneThatOpens(around, name);
  if (!its) return null;
  const on = await its.me.people(its.one.address);
  if (!on) around.complain(`The hub at ${hostOf(its.me.hub.address)} knows no lists yet, so nobody can be invited to a map there. A link works.`);
  return on && { ...its, on, how: `npx system-map-wiki people ${short(its.one)}` };
}

/** The same, for whoever wants to change something there. What is new on it comes first. */
async function toChange(around: Around, name: string): Promise<There | null> {
  const its = await listOf(around, name);
  const news = its ? newsOf(around, its.one) : [];
  if (news.length) around.say(`${news.join(" ")}\n`);
  return its;
}

/* ---------- who is on it ---------- */

const can = (may: number) => `can ${inARow(whatTheyCan(may))}`;
/** What somebody needs to say yes. With only a browser they read and ask. */
const saysYesIn = (may: number) => (may & ~ASKING ? "In their browser they only get to read and ask. For the rest they say yes on their computer: npx system-map-wiki open." : "They say it in their browser, and need nothing else.");
const lastDayOf = ({ until }: Pick<Somebody, "until">) => (until === null ? "" : dayInWords(dayOf(until)));

/** One line for each of them. */
function about(one: Somebody): string {
  if (one.is === "owner") return one.isMe ? "you: the map is yours" : "the owner of the map";
  if (one.is === "invitation") return `${one.name}: invited until ${lastDayOf(one)}, and has said nothing yet. Then they ${can(one.may)}`;
  const came = one.questions ? `. ${some(one.questions, "question")} came from them` : "";
  const takes = one.takesIt === "asked" ? ". You have offered them the map, and they haven't taken it yet" : one.takesIt === "yes" ? ". They take the map" : "";
  const has = one.isInABrowser ? ". They have only a browser" : "";
  return `${one.isMe ? `you, as "${one.name}"` : one.name}: ${can(one.may)}${has}${came}${takes}`;
}

export async function showPeople(around: Around, name: string): Promise<boolean> {
  const its = await listOf(around, name);
  if (!its) return false;
  const { one, but, on, how } = its;
  const who = on.isAll ? "Who gets in with a key of their own:" : "You are on the list of this map. You see yourself there, and whom you have let in:";
  around.say([`${sentOn(one)}.${but}${andNews(around, one)}`, ...(on.login ? [`The map asks for the login at ${hostOf(on.login.issuer)}. ${onlyThose(on.login)}`] : []), `${who}\n\n${on.all.map((p) => `  ${about(p)}${p.link ? `\n    ${p.link}` : ""}`).join("\n")}`, whatElse(on, how)].join("\n\n"));
  return true;
}

function whatElse({ me: { is, may }, isAll, login }: People, how: string): string {
  const says = [
    may & MAY.invite && `To invite somebody: ${how} --invite "Marta"\nThey can read the map then, ask and answer. With --may you say it differently, such as --may "ask, change". There are: ${RIGHTS_IN_WORDS.join(", ")}.`,
    isAll && `To change that for somebody: ${how} --change "Marta" --may "read"\nTo take somebody off the list: ${how} --end "Marta"`,
    is === "person" && `To take yourself off it: ${how} --leave`,
    is === "owner" && !login && `To let in only those who have signed in at your company, too: ${how} --company-login, and behind it what ${HOW_A_COMPANY_DOES_IT} says`,
    is === "owner" && login && `To ask for no login any more: ${how} --no-company-login`,
  ];
  return says.filter(Boolean).join("\n");
}

/** The same for another program. No invitation stands in it, so whoever reads it gets in nowhere. "id" says who is meant, and "from" with which name they would invite somebody. */
export async function peopleForAProgram(around: Around, name: string): Promise<boolean> {
  const its = await listOf(around, name);
  if (!its) return false;
  const { one, on } = its;
  const from = on.me.may & MAY.invite ? await theirOwn(its) : "";
  const people = on.all.map((p) => ({
    id: p.way, name: p.name, is: p.is, isMe: p.isMe, can: rightsInWords(p.may), says: can(p.may), day: p.day, until: p.until === null ? null : dayOf(p.until), questions: p.questions, isInABrowser: p.isInABrowser ?? false, takesIt: p.takesIt ?? null,
  }));
  around.say(JSON.stringify({ short: short(one), name: one.name, me: { is: on.me.is, name: one.as ?? "", can: rightsInWords(on.me.may) }, isAll: on.isAll, login: on.login ?? null, from, news: newsOf(around, one), people }, null, 2));
  return true;
}

/* ---------- inviting somebody ---------- */

export type Wanted = {
  may: string | undefined;
  /** The name with which they invite. It is said once, and stays the same for all of their maps. */
  from: string | undefined;
  isCopied: boolean;
};

/** What somebody has typed behind --may, or null, and then they have read what there is. */
function rightsIn({ complain }: Around, typed: string): number | null {
  const may = rightsFrom(typed);
  if (typeof may === "number" && may) return may;
  complain(`${typeof may === "number" ? "Say what they can do" : `"${may.isNone}" is nothing that somebody can be allowed`}. There are: ${RIGHTS_IN_WORDS.join(", ")}. Several go together like this: --may "ask, change"`);
  return null;
}

/** A name for the list of a map, or null, and then they have read why not. */
function nameFor({ complain }: Around, typed: string, whatFor: string): string | null {
  const name = nameIn(typed);
  if (name && [...name].length <= LONGEST_FOR_ONE) return name;
  complain(name ? `A name has ${LONGEST_FOR_ONE} letters at most.` : whatFor);
  return null;
}

/** With which name they invite somebody, or give a map away. The first time it is the one that the map calls responsible, and they read it in what the command says. */
const theirOwn = async ({ me, one }: There): Promise<string> => one.as || (await me.theirName()) || responsibleIn(await me.get(one.address));
const nameOfWhoSays = async (around: Around, its: There, typed: string | undefined) =>
  nameFor(around, typed ?? (await theirOwn(its)), 'Say with which name you do this, so that they know who it is: --from "Anna"');

/** Lets somebody in. The invitation is shown, or it goes into the clipboard and nobody reads it here. */
export async function inviteOne(around: Around, name: string, typed: string, { may: said, from, isCopied }: Wanted): Promise<boolean> {
  const called = nameFor(around, typed, "Say for whom it is. That is the name with which they stand on the list, and with which they ask and answer.");
  const may = said === undefined ? USUALLY : rightsIn(around, said);
  const its = called !== null && may !== null ? await toChange(around, name) : null;
  if (!its) return false;
  return invites(around, its, { called: called!, may: may!, from, isCopied, place: null });
}

/** Somebody on the list has lost their key. They get their own place back with a new one, and keep their name and what they have said. */
export async function inviteAgain(around: Around, name: string, which: string, { may: said, from, isCopied }: Wanted): Promise<boolean> {
  const may = said === undefined ? undefined : rightsIn(around, said);
  const its = may === null ? null : await toChange(around, name);
  if (!its) return false;
  const one = theOne(its, which, "person");
  return invites(around, its, { called: one.name, may: may ?? one.may & ~MAY.own, from, isCopied, place: one.way });
}

async function invites(around: Around, its: There, { called, may, from: typed, isCopied, place }: { called: string; may: number; from: string | undefined; isCopied: boolean; place: string | null }): Promise<boolean> {
  const { me, one, on, how } = its;
  const from = await nameOfWhoSays(around, its, typed);
  if (from === null) return false;
  const also = `${alsoInside(await openBoxesAt(its))}${on.login ? ` Before the map opens, they also sign in at ${hostOf(on.login.issuer)}.` : ""}`;
  const link = (await me.invite(one.address, { name: called, may, from, called: one.name, place }))!; // there is a list, so it takes one
  const after = `With a yes they ${can(may)}.${also} ${saysYesIn(may)}${place ? " Their old key opens nothing there from then on." : ""}`;
  const reads = `They read that "${from}" invites them. When that should be another name: --from`;
  if (isCopied) return copied(around, link, `The invitation for ${called} is made and copied. It works once, and for a week, so send it in a way that only they can read. ${after} ${reads}`, one, "people");
  around.say(
    `This invitation is for ${called} alone. Whoever opens it first gets the place on the list, so send it in a way that only they can read:\n\n  ${link}\n\nIt works once, and for a week. ${after} ${reads}\nTo see who has said yes: ${how}\nWhen it isn't needed any more: ${how} --end ${asTyped(called)}`,
  );
  return true;
}

/** Puts an invitation that is still open into their clipboard once more. */
export async function copyInvitation(around: Around, name: string, which: string): Promise<boolean> {
  const its = await toChange(around, name);
  if (!its) return false;
  const one = theOne(its, which, "invitation");
  return copied(around, one.link!, `The invitation for ${one.name} is copied. It works once, and until ${lastDayOf(one)}, so send it in a way that only they can read.`, its.one, "people");
}

/** Whom somebody means, by the name on the list, or by the id. A new invitation to somebody's own place has the same name as they do. */
function theOne({ on, how }: There, which: string, ...kinds: Somebody["is"][]): Somebody {
  const said = nameIn(which).toLowerCase();
  const found = on.all.filter((one) => kinds.includes(one.is) && (one.way === which || (one.name && one.name.toLowerCase() === said)));
  if (found.length === 1) return found[0]!;
  if (!found.length) throw new Error(`There is no "${which}" on this list${kinds.join() === "person" && on.all.some((one) => one.name.toLowerCase() === said) ? " yet, only an invitation" : ""}. Who is on it: ${how}`);
  throw new Error(`Two are called "${which}" there. Say which one you mean with the id in place of the name:\n\n${found.map((one) => `  ${one.way}  ${about(one)}`).join("\n")}`);
}

/* ---------- what they can do, and who goes ---------- */

/** What a change of the list says when it is done, and what was new on it in the meantime. */
const done = (around: Around, { one }: There, says: string) => around.say(`\n${says}${andNews(around, one)}`);

export async function changeOne(around: Around, name: string, which: string, said: string, isYes: boolean): Promise<boolean> {
  const may = rightsIn(around, said);
  const its = may === null ? null : await toChange(around, name);
  if (!its) return false;
  const one = theOne(its, which, "person");
  around.say(`${sentOn(its.one)}\n\n  Now ${one.name} ${can(one.may)}.\n  Then ${one.name} ${can(may!)}.`);
  const agreed = await isAgreed(around, isYes, "\nChange it?", { no: "Nothing has changed.", toDoIt: `${its.how} --change ${one.way} --may "${rightsInWords(may!).join(", ")}" --yes` });
  if (agreed !== "yes") return agreed === "no";
  await its.me.change(its.one.address, one.way, may!);
  done(around, its, `It is changed, and counts from now on.${may! & MAY.ask ? "" : " What they have asked stays there."}`);
  return true;
}

/** Takes somebody off the list, or ends an invitation. */
export async function endPerson(around: Around, name: string, which: string, { isYes, withQuestions }: { isYes: boolean; withQuestions: boolean }): Promise<boolean> {
  const { say, complain } = around;
  const its = await toChange(around, name);
  if (!its) return false;
  const { me, one: map, how } = its;
  const one = theOne(its, which, "person", "invitation");
  if (one.isMe) throw new Error(`That is you. To take yourself off the list: ${how} --leave`);
  const n = one.questions;
  const theirs = !n ? "" : withQuestions ? `\n\n${n === 1 ? "The question that came from them goes" : `The ${n} questions that came from them go`}, too, with everything that people have answered there.` : `\n\nWhat they have asked and answered stays, with their name. When that should go, too: --with-questions`;
  say(`${one.is === "person" ? "They would get in no more, and the map would get a new key" : "This invitation would open nothing any more"}. Everybody else gets in as before:\n\n  ${sentOn(map)}\n  ${about(one)}${theirs}${stillInside(await openBoxesAt({ me, one: map }))}`);
  const agreed = await isAgreed(around, isYes, one.is === "person" ? `\nTake ${one.name} off the list?` : "\nEnd it?", { no: "Nothing has changed.", toDoIt: `${how} --end ${one.way}${withQuestions ? " --with-questions" : ""} --yes` });
  if (agreed !== "yes") return agreed === "no";
  const { letIn, knew, but } = await me.takeOff(map.address, one.way, { withQuestions });
  const stay = letIn.length ? ` ${inARow(letIn)} ${letIn.length === 1 ? "was" : "were"} let in by them, and ${letIn.length === 1 ? "stays" : "stay"}.` : "";
  done(around, its, `${one.is === "person" ? `${one.name} is off the list. What they have seen or copied by now, nobody can take back.` : "It has ended."}${whatTheyKnow(knew, map)}${stay}`);
  if (but) complain(`Only the new key for the map is still missing, and it comes the next time you look at this list. ${but}`);
  return but === null;
}

/** Somebody takes themselves off the list of a map that isn't theirs. When they don't get in there any more, it only goes from their own. */
export async function leaveOne(around: Around, name: string, isYes: boolean): Promise<boolean> {
  const me = await whoSends(around);
  if (!me) {
    around.complain(NOTHING_YET);
    return false;
  }
  const one = await oneOf(me, await me.all(), name);
  const { is, may, silent } = (await me.look([one])).get(one.address)!;
  const how = `npx system-map-wiki people ${short(one)}`;
  if (may === undefined ? !one.as : may === ALL) throw new Error(`This map is yours, so you can't leave its list. To take it back: npx system-map-wiki take-back ${short(one)}\nTo give it to somebody on the list: ${how} --give-to "Marta"`);
  const isOut = is === "no way in";
  around.say(`${isOut ? "You don't get in there any more, so this only goes from your own list" : silent ? `${hostOf(silent)} doesn't answer now. So this only goes from your own list, and you still stand on the one of the map` : "You would get in there no more, and somebody would have to invite you again. What you have asked and sent there stays"}:\n\n  ${sentOn(one)}`);
  const agreed = await isAgreed(around, isYes, isOut || silent ? "\nTake it off your list?" : "\nTake yourself off the list?", { no: "Nothing has changed.", toDoIt: `${how} --leave --yes` });
  if (agreed !== "yes") return agreed === "no";
  const { but } = await me.leave(one.address);
  around.say(`\n${isOut || but ? "It" : "You are off the list, and the map"} is gone from yours. What you have fetched stays in your folders.${but ? ` You still stand on the list of the map, because that couldn't be told.` : ""}`);
  return true;
}

/* ---------- to whom it belongs ---------- */

/** Offers the map to somebody on the list. When they have said that they take it, the same command gives it to them. */
export async function giveOne(around: Around, name: string, which: string, { from: typed, isYes }: { from: string | undefined; isYes: boolean }): Promise<boolean> {
  const its = await toChange(around, name);
  if (!its) return false;
  const { me, one: map, on, how } = its;
  if (on.me.is !== "owner") throw new Error("This map isn't yours, so you can't give it to somebody else.");
  const one = theOne(its, which, "person");
  if (one.takesIt === "asked") {
    around.say(`You have offered this map to ${one.name} already, and they haven't taken it yet. They do that with this: ${how} --take`);
    return true;
  }
  const from = await nameOfWhoSays(around, its, typed);
  if (from === null) return false;
  const isTaken = one.takesIt === "yes";
  around.say(
    isTaken
      ? `${one.name} takes this map. From then on it is theirs, and only they can give it to somebody else or take you off the list. You stay on it, as "${from}", and can do everything else. All links stay good:\n\n  ${sentOn(map)}`
      : `You would offer this map to ${one.name}. Nothing changes before they have said that they take it, and you have said it once more:\n\n  ${sentOn(map)}`,
  );
  const agreed = await isAgreed(around, isYes, isTaken ? "\nGive it to them?" : "\nOffer it to them?", { no: "Nothing has changed.", toDoIt: `${how} --give-to ${one.way}${typed === undefined ? "" : ` --from ${asTyped(from)}`} --yes` });
  if (agreed !== "yes") return agreed === "no";
  let is = await me.giveTo(map.address, one.way, from);
  if (is === "needs it") {
    const only = { title: `Give "${map.name || short(map)}" to ${one.name}`, says: `From then on only ${one.name} can give this map to somebody else, or take you off its list. So it needs your spare key.`, does: "Give it to them" };
    const isGiven = await withTheSpareKey(around, only, async (spare) => void (is = await me.giveTo(map.address, one.way, from, spare)));
    if (!isGiven) {
      around.say("Nothing has changed.");
      return false;
    }
  }
  done(around, its, is === "given" ? `The map belongs to ${one.name} now. You are on its list, as "${from}".` : `It is offered. ${one.name} takes it with this: ${how} --take\nAfter that, this command gives it to them.`);
  return true;
}

/** Whoever was offered a map says that they take it. */
export async function takeOne(around: Around, name: string, isYes: boolean): Promise<boolean> {
  const its = await toChange(around, name);
  if (!its) return false;
  const mine = its.on.all.find(({ isMe }) => isMe);
  if (!mine?.takesIt) throw new Error(its.on.me.is === "owner" ? "This map is yours already." : "Nobody has offered you this map.");
  if (mine.takesIt === "yes") throw new Error("You have said so already. It is yours as soon as whoever has it now has confirmed it.");
  around.say(`This map would be yours: you decide who gets in and what each of them can do, and only you can give it to somebody else. Whoever has it now has to confirm it:\n\n  ${sentOn(its.one)}`);
  const agreed = await isAgreed(around, isYes, "\nTake it?", { no: "Nothing has changed.", toDoIt: `${its.how} --take --yes` });
  if (agreed !== "yes") return agreed === "no";
  await its.me.takeIt(its.one.address);
  around.say("\nYou have said that you take it. It is yours as soon as whoever has it now has confirmed it.");
  return true;
}

/* ---------- the login of a company ---------- */

const HOW_A_COMPANY_DOES_IT = "https://github.com/smallboxlabs/system-map-wiki/blob/main/docs/company-login.md";
/** Everybody can have an account there, so somebody has to say whose people are meant. And it gives a page no answer for a code, so there the page asks for the answer at once. */
const GOOGLE = "https://accounts.google.com";
const A_CLAIM = /^([^=\s]+)=(\S.*)$/;

/** What the login has to say about somebody: "hd=example.com", and several with commas between them. Null: it can't be read. */
function whatItSays(typed: string): Login["only"] | null {
  const claims = typed.split(/,\s*(?=[^,=\s]+=)/).map((one) => A_CLAIM.exec(one.trim()));
  return claims.some((one) => one === null) ? null : Object.fromEntries(claims.map((one) => [one![1]!, one![2]!]));
}
const claimsOf = ({ only }: Login) => Object.entries(only).map(([claim, value]) => `${claim}=${value}`);
const onlyThose = (login: Login) => `Whoever gets in also has to sign in there, every twelve hours${claimsOf(login).length ? `, and only when it says ${inARow(claimsOf(login))} about them` : ""}. Only the owner doesn't have to.`;
/** For whoever copies the whole line. */
const asOneWord = (typed: string) => (/^[\w.:/@=~-]+$/.test(typed) ? typed : /^[\w.:/@=~, -]+$/.test(typed) ? `"${typed}"` : '"…"');

export type WhichLogin = { issuer: string; client: string | undefined; only: string | undefined };

/** From now on nobody but the owner gets in at this map who hasn't signed in there, too. */
export async function askForLogin(around: Around, name: string, { issuer: typed, client, only: said }: WhichLogin, isYes: boolean): Promise<boolean> {
  const [issuer, only, isGoogle] = [typed.trim(), said === undefined ? {} : whatItSays(said), typed.trim().replace(/\/$/, "") === GOOGLE];
  const why = !/^https?:\/\/[^/\s]+/.test(issuer) || !URL.canParse(issuer) ? `"${typed}" is no address of a login. It begins with https://, such as https://login.microsoftonline.com/<number of your company>/v2.0`
    : !client?.trim() ? "Say what our page is called at that login, too. Whoever registers it there gets a number or a name for it: --client <number>"
    : only === null ? "Say it with the word that the login uses, such as --only hd=example.com"
    : isGoogle && !only["hd"] ? "Everybody can have an account at Google. So say for whose people the map is: --only hd=example.com"
    : null;
  if (why !== null) {
    around.complain(`${why}\nHow it goes, step by step: ${HOW_A_COMPANY_DOES_IT}`);
    return false;
  }
  const its = await toChange(around, name);
  if (!its) return false;
  const { me, one: map, on, how } = its;
  if (on.me.is !== "owner") throw new Error("Only whoever the map belongs to can say for which login it asks.");
  const login: Login = { issuer: isGoogle ? GOOGLE : issuer, client: client!.trim(), scope: isGoogle ? "openid email" : "openid", type: isGoogle ? "id_token" : "code", only: only! };
  const [host, back] = [hostOf(issuer), await comesBackTo(map.hub || me.hub.address, login.issuer)];
  around.say(
    [
      sentOn(map),
      `From then on nobody but you gets in at this map who hasn't signed in at ${host}, too: with a link, from the list, on a phone and with an AI. ${onlyThose(login).replace(/ Only the owner.*/, "")} Who gets in at all, and what they can do, stays as it is.`,
      `So whoever leaves your company gets in no more, twelve hours later at the most. You are different, because the map is yours. When you leave, give it to somebody else first.`,
      `That login leads people back to this address, letter by letter. So it has to stand there first, for ${login.client}:\n\n  ${back}\n\nHow that goes, step by step: ${HOW_A_COMPANY_DOES_IT}`,
    ].join("\n\n"),
  );
  const toDoIt = [how, "--company-login", asOneWord(login.issuer), "--client", asOneWord(login.client), ...(said === undefined ? [] : ["--only", asOneWord(said)]), "--yes"].join(" ");
  const agreed = await isAgreed(around, isYes, "\nAsk for this login?", { no: "Nothing has changed.", toDoIt });
  if (agreed !== "yes") return agreed === "no";
  await me.askForLogin(map.address, login);
  done(around, its, `The map asks for this login now. You see nothing of it yourself. So try it as somebody else would: open one of its links in a private window, and sign in there. When that doesn't work, this takes it away again: ${how} --no-company-login`);
  return true;
}

/** And from now on it asks for none. */
export async function askForNone(around: Around, name: string, isYes: boolean): Promise<boolean> {
  const its = await toChange(around, name);
  if (!its) return false;
  const { me, one: map, on, how } = its;
  if (on.me.is !== "owner") throw new Error("Only whoever the map belongs to can say for which login it asks.");
  if (!on.login) {
    around.say("This map asks for no login.");
    return true;
  }
  around.say(`${sentOn(map)}\n\nEverybody who has a link to this map, or a place on its list, would get in again without signing in at ${hostOf(on.login.issuer)}. That holds for people who have left your company, too.`);
  const agreed = await isAgreed(around, isYes, "\nAsk for no login any more?", { no: "Nothing has changed.", toDoIt: `${how} --no-company-login --yes` });
  if (agreed !== "yes") return agreed === "no";
  await me.askForLogin(map.address, null);
  done(around, its, "The map asks for no login any more.");
  return true;
}

/* ---------- with an invitation in one's hands ---------- */

/** Somebody has got an invitation. They read what it is, and with their yes they stand on the list, with a key of their own. The first one makes that key. */
export async function sayYes(around: Around, link: Link, isYes: boolean): Promise<boolean> {
  const { say, complain, home } = around;
  const before = await whoSends(around);
  const known = (await before?.all())?.find(({ address }) => address === link.address);
  const its = await readInvitation(link).catch((e: Error) => e);
  if (known && (its instanceof Error || !known.as)) {
    say(known.as ? `You are on the list of this map already, as "${known.as}": ${sentOn(known)}\n\n${howOn(known)}` : `This map is yours, so nobody has to let you in: ${sentOn(known)}`);
    return true;
  }
  const isGood = (now: Invitation | Error): now is Invitation => {
    if (now instanceof Error) complain(`${now.message}\nWhen somebody has used it who isn't you, tell whoever has sent it to you. They can take that one off the list, and invite you again.`);
    return !(now instanceof Error);
  };
  if (!isGood(its)) return false;
  const clean: Invitation = { ...its, called: nameIn(its.called), from: nameIn(its.from), name: nameIn(its.name) };
  const isOurs = link.hub === HUB;
  const key = before ? "" : `\n\n${firstKeyHere(`${isOurs ? "" : `It is for the hub at ${hostOf(link.hub)}, and maps that you send yourself would go there, too. `}Only with it do you get in at this map, and the invitation works only once.`)}`;
  say(`${invitationInWords(clean)}\n\nThe map stands at ${hostOf(link.hub)}, locked. ${clean.from} has typed these names, and nobody has checked them.${key}`);
  const agreed = await isAgreed(around, isYes, "\nSay yes?", { no: "Nothing was sent, and the invitation still works.", toDoIt: "npx system-map-wiki open --yes" });
  if (agreed !== "yes") return agreed === "no";

  const file = keyFileIn(home);
  if (!before) await file.make(await textOfNewKey(isOurs ? undefined : link.hub));
  const me = (await whoSends(around))!;
  const said = await me.sayYes(link).catch((e: Error) => e);
  if (said instanceof Error) {
    if (isGood(await readInvitation(link).catch((e: Error) => e))) throw said; // else somebody was faster
    return false;
  }
  const { address, name, but } = said;
  const one = { address, name: clean.called, day: "", as: name } satisfies Found;
  say(`\nYou are on the list of "${clean.called}" now, as "${name}".\n\n${howOn(one)}`);
  if (!before) say(`\nThis was the first time from this computer, so you have a key of your own now: ${file.place}\nOnly with it do you get in. ${WRITE_IT_DOWN}`);
  if (but) complain(`Only your own list of maps doesn't have it yet, so another computer of yours doesn't know it. ${but}`);
  if (around.ask && around.browse) await openOne(around, short(one));
  return but === null;
}

const howOn = (one: Found) =>
  `To open it in your browser: npx system-map-wiki links ${short(one)} --open\nTo bring its files into a folder: npx system-map-wiki fetch ${short(one)}\nAll maps that you get into: npx system-map-wiki links`;
