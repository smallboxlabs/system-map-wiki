// What happens behind the button Share, in the wiki on somebody's own computer. A window for them alone shows what would go, sends it with their click, and gives them the
// links. The page of the wiki gets none of that, because every program on this computer can ask that one, and a yes has to be somebody's own.

import { isDeepStrictEqual } from "node:util";
import { dayInWords, hasTheTalk, type Question, read, readQuestions, type Texts } from "../core/index.ts";
import type { Files } from "../files/index.ts";
import { ALL, type Found, type Looked, MAY, type No, type Sent, SHORT } from "../links/index.ts";
import type { Deeds, ForOne, Sharing } from "../server/index.ts";
import { type Around, short } from "./around.ts";
import { alsoInside, openBoxes, theyLeave } from "./boxes.ts";
import { itsUsualLink } from "./its-links.ts";
import { asItIsNow, nameOf, type Them } from "./links.ts";
import { aWindow, firstKeyHere, WRITE_IT_DOWN } from "./me.ts";
import { leftUnsaid, newsOf } from "./news.ts";
import { asItWouldGo, factsOf, getReady, hasThisName, IT_IS_YOURS, itGoesAlong, itIsAnother, itWouldStandAt, ONLY_WITH_IT, READ_IT, type Ready, sentAgain, type Talk, type There, toBeTried, toLookInside, typeToSend, whatItReplaces, whatStandsThere, whoLooksInside } from "./sending.ts";

const NO_BROWSER = "No window has opened, so nothing was sent. To send the map from a terminal, type this in its folder: npx system-map-wiki link";
const NOT_THERE = "This map doesn't stand there now, so there is no link to it. Press Share once more to see why.";
const LATE = "Something is different than what you have seen here. So nothing was sent, and this is how it would go now.";

/** Each time it opens the window anew, and the one before closes. "looks" is how they see the map now, and only the page of that window understands it. */
export function sharing(files: Files, around: Around): (looks?: string) => Promise<{ isOpen: true } | No> {
  let last: Promise<ForOne | null> = Promise.resolve(null);
  return async (looks = "") => {
    void last.then((its) => its?.close(), () => {});
    last = aWindow(around, deedsOf(files, around, looks), "send");
    return (await last) ? { isOpen: true } : { cannot: NO_BROWSER };
  };
}

/* ---------- what the window can do ---------- */

function deedsOf(files: Files, around: Around, looks: string): Deeds {
  const said: string[] = [];
  /** What comes up on the way stands in this window, and not in the terminal of the wiki. There nobody looks now. */
  const told: Around = { ...around, say: () => {}, complain: (text) => void said.push(text), heard: new Map() };
  const news = (its: { address: string } | null): string[] => [...said.splice(0), ...(its ? newsOf(told, its) : []), ...leftUnsaid(told)];

  const see = async (wanted: unknown): Promise<{ sharing: Sharing; there: There; ready: Ready | null }> => {
    const texts = await files.read();
    const asked = readQuestions(texts.questions).questions;
    const there = await whatStandsThere(files, told);
    const { me, before, stands, last } = there;
    const talk = TALKS.find((one) => one === wanted) ?? asLastTime(last, asked);
    const links = before && stands && !isAnotherMap(before, texts.map) ? await linksThere(me, before, stands, last) : null;
    const its = (rest: Partial<Sharing>, ready: Ready | null = null) => {
      const sharing = { map: nameOf(read(texts.map).map), short: before ? short(before) : "", talk: asked.length ? talk : null, stands: "", goes: null, why: "", links, looks, ...rest, news: news(before) };
      return { sharing, there, ready };
    };

    const here = asItWouldGo(texts, { day: around.today(), talk, toTry: last?.toTry ?? false });
    if ("cannot" in here) return its({ why: here.cannot });
    if (before && last && isTheSame(last, here.sent)) return its({ stands: `Everybody who has a link to it sees the map as it is here${asked.length && talk === "none" ? ", without its questions" : ""}: ${last.number ? `version ${last.number}, ` : ""}sent on ${dayInWords(last.day)}.` });
    const ready = await getReady(files, told, here, there, { again: typeToSend({ talk, toTry: last?.toTry ?? false }) });
    if ("cannot" in ready) return its({ why: ready.cannot });
    return ready.isOlder ? its({ why: sentAgain(before!, stands!) }) : its({ goes: whatGoes(files, ready, there) }, ready);
  };

  return {
    look: async ({ talk }) => (await see(talk)).sharing,
    /** "mark" is what they have seen. When something is different by now, nothing goes, and they see it anew. */
    send: async ({ mark, talk }) => {
      const { sharing: its, there, ready } = await see(talk);
      if (!ready) return its;
      if (mark !== ready.mark) return { ...its, done: [LATE] };
      const { from, address, went } = await ready.send();
      const { before, stands, isFirst } = there;
      const isNew = !before || stands?.is === "nothing";
      const done = [
        isNew ? "The map stands there now." : `${went.number === null ? "The new version" : `Version ${went.number}`} stands there now, for everybody who has a link to it.`,
        ...(isNew ? ["When it changes, press Share again, and the same links show the new version."] : []),
        ...(await theyLeave(from, ready.leaves)),
        ...(!before && ready.boxes.length ? [toLookInside(ready.boxes)] : []),
        ...(isFirst ? [`This was the first map from this computer, so you have a key of your own now. ${IT_IS_YOURS} ${WRITE_IT_DOWN}`] : []),
      ];
      const links = await linksNow(from, address, ready.goes).catch(() => ({ ask: null, others: 0, seesAll: true, canMake: true, canAsk: went.number !== null, signIn: "", inside: "", ...its.links, read: went.link || null })); // it has gone, whether the hub says more now or not
      return { ...its, short: address.slice(0, SHORT), goes: null, links, done } satisfies Sharing;
    },
    /** One of the two usual links, when there is none yet. */
    link: async ({ mayAsk }) => {
      const { me, before, stands } = await whatStandsThere(files, told);
      if (!before || !stands || !isOpen(stands) || isAnotherMap(before, (await files.read()).map)) throw new Error(NOT_THERE);
      const link = await itsUsualLink(told, me, before, mayAsk === true);
      if (!link) throw new Error(news(before).join("\n"));
      return { link, news: news(before) };
    },
  };
}

/* ---------- what stands there ---------- */

const isOpen = ({ is }: Looked): boolean => is === "as sent" || is === "something else";
/** Whoever copies a folder to begin another map has the address of the first one there, too. So its links aren't those of this map. */
const isAnotherMap = ({ name }: Found, texts: Texts): boolean => name !== nameOf(read(texts).map);

/** "sent" is what stands there, and null when nobody here can open it. */
async function linksThere(me: Them, { address, hub }: Found, stands: Looked, sent: Sent | null): Promise<Sharing["links"]> {
  if (!isOpen(stands)) return null;
  const [all, may] = [await me.links(address), stands.may ?? ALL];
  const usual = (mayAsk: boolean) => all.find((one) => !one.name && one.mayAsk === mayAsk)?.link ?? null;
  const [read, ask] = [usual(false), usual(true)];
  return {
    read, ask, others: all.length - [read, ask].filter(Boolean).length, seesAll: (may & MAY.manage) !== 0, canMake: (may & MAY.link) !== 0, canAsk: stands.asked !== null,
    signIn: stands.login ?? "", inside: sent ? alsoInside(openBoxes(sent, hub || me.hub.address)).trim() : "",
  };
}
async function linksNow(me: Them, address: string, sent: Sent): Promise<Sharing["links"]> {
  const one = (await me.all()).find((its) => its.address === address)!;
  return linksThere(me, one, await asItIsNow(me, one), sent);
}

const TALKS: readonly Talk[] = ["questions", "all", "none"];
/** What goes along of what people have asked, as they have sent it the last time. */
function asLastTime(last: Sent | null, asked: readonly Question[]): Talk {
  const sent = last ? readQuestions(last.questions).questions : [];
  if (hasTheTalk(sent)) return "all";
  return last && !sent.length && asked.some(({ day }) => day <= last.day) ? "none" : "questions";
}

/** The same files can have other ends of their lines on another computer, and nobody sees that. */
const plain = (texts: Texts) => Object.fromEntries(Object.entries(texts).map(([file, text]) => [file, text.replaceAll("\r\n", "\n")]));
const isTheSame = (one: Sent, other: Sent): boolean => isDeepStrictEqual(...([one, other].map((its) => [plain(its.map), plain(its.questions), its.toTry ?? false]) as [unknown, unknown]));

/* ---------- what would go ---------- */

function whatGoes(files: Files, { map, name, sent, goes, leaves, boxes, goAlong, talk, isAnother, same, mark }: Ready, { me, isFirst, before, stands, last }: There): NonNullable<Sharing["goes"]> {
  const { inIt, named, addresses, code, stays } = factsOf(map, goes, { withAnswers: talk === "all" });
  const facts: [string, string][] = [["In it", inIt], ["Who is named", named], ["Addresses in it", addresses], ["Places in the code", code], ["What stays here", stays]];
  return {
    replaces: [...(before && stands ? [whatItReplaces(before, stands, last)] : []), ...(isAnother ? [itIsAnother(before!, name, files)] : [])],
    facts: facts.filter(([, is]) => is),
    says: [
      ...same.map((one) => hasThisName(one, typeToSend({ talk, toTry: sent.toTry ?? false }))),
      ...toBeTried(map, goes),
      ...(goAlong.length ? [itGoesAlong(goAlong)] : []),
      ...whoLooksInside(boxes, goes.inside, leaves),
      READ_IT,
      itWouldStandAt(me.hub.address),
      ...(isFirst ? [firstKeyHere(ONLY_WITH_IT)] : []),
    ],
    does: !before ? "Send it, and get a link" : isAnother ? `Send it in the place of "${before.name}"` : stands?.is === "nothing" ? "Send it again" : "Send the new version",
    mark,
  };
}
