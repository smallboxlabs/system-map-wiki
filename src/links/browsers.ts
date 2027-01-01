// The browsers that somebody has connected, such as the one on their phone. Their computers look after them: at every map each browser has a line of its own, and
// it has a list that says which maps there are. Whoever looks at their maps brings both in step with what is new. So whatever breaks off in the middle, the
// next look goes on with it.

import { endWay, type Hub, type Listed, lookAt, sideBySide, whoGetsIn } from "./hub.ts";
import { changeIts, forgetIts, itsList } from "./its-list.ts";
import { itsOwn, listName, secretAt } from "./keys.ts";
import { linkForThem } from "./link.ts";
import { utf8, versionOf } from "./lock.ts";
import { addWay, type At, atTheirPlace, inOrder, type Memory, type State, today } from "./one-map.ts";
import type { OwnList } from "./own-list.ts";
import { ASKING, type Connected, type Its, type ItsMap, type Kept, type List } from "./packets.ts";
import { aBrowser } from "./ways.ts";

/** It is over when it hasn't come for so many days. The hub says the same of its lines. */
const STAYS = 30;
/** The hub has no room for more of one person. */
const MOST = 5;

/** What somebody may do at each map that was just looked at. Null: they don't get in there, or nothing stands there. */
export type Looks = ReadonlyMap<string, number | null>;

/** "id" is a short name for it. "came" is the day on which it was here last, in days since 1970. Null: it is on its way out, and at some map it couldn't be ended yet. */
export type OneBrowser = { id: string; name: string; day: string; came: number | null };

export type Browsers = {
  /** One that has gone since they have looked last is ended everywhere first. */
  all(): Promise<OneBrowser[]>;
  /** Says why there is no room for one more. Null: there is. */
  isFull(): Promise<string | null>;
  /** From now on it gets in at all of their maps, and it has a list of them. */
  connect(browser: Connected): Promise<void>;
  /** It gets in nowhere any more. "but" says why it couldn't be ended at some map yet. Then the next look at their maps goes on. */
  disconnect(id: string): Promise<{ but: string | null }>;
  /** Brings lines and lists in step with what was seen at these maps. What stands there for any other one stays. "isNew": their place at these is a new one, so no browser gets in there yet, whatever its list says. "all" is their own list, when somebody has just read it. */
  inStep(looks: Looks, its?: { isNew?: boolean; all?: List | null }): Promise<void>;
};

const whyIn = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function browsersOf({ list, hub, memory, at, day }: { list: OwnList; hub: Hub; memory: Memory; at(address: string): Promise<At>; day(): string }): Browsers {
  /** What a browser comes with at this map, and the hash of what it shows. That is all that the hub knows of it. */
  async function shows(key: string, { place, address }: At): Promise<{ secret: string; proof: string }> {
    const secret = await secretAt(key, place.hub.address, address);
    return { secret, proof: await versionOf(utf8((await itsOwn(secret)).proof)) };
  }
  const mineIn = ({ lines, me }: State): Listed[] => lines.filter(({ kind, by }) => kind === "browser" && by === me.way);

  /**
   * From now on each of these gets in at this map, and may do as much there as its person, but never more than ask. A line of theirs for a browser that they
   * don't know ends. "links" are in the order of the browsers, and null is one that couldn't be let in. Null: they don't get in there themselves.
   */
  async function letIn(its: At, browsers: readonly Connected[]): Promise<{ may: number; links: (string | null)[] } | null> {
    const wanted = await Promise.all(browsers.map(({ key }) => shows(key, its)));
    let state = await atTheirPlace(its, memory); // a browser of theirs is their own, and a map that asks for a login asks it there
    if (!state) return null;
    const may = state.me.may & ASKING;
    const isRight = (line: Listed, of = wanted) => line.may === may && of.some(({ proof }) => proof === line.proof);
    let wrong = mineIn(state).filter((line) => !isRight(line));
    if (wrong.length) {
      const now = (await list.whole())?.browsers ?? []; // another computer can have connected one in this moment, and it stands on their list first
      const known = await Promise.all(now.map(({ key }) => shows(key, its)));
      wrong = wrong.filter((line) => !isRight(line, known));
      for (const { way } of wrong) await endWay(its.place, its.own.proof, way, false);
      if (wrong.length) state = (await atTheirPlace(its, memory)) ?? state;
    }
    const links: (string | null)[] = [];
    for (const { secret, proof } of wanted) {
      const has = (there: State | null) => there !== null && mineIn(there).some((line) => line.proof === proof);
      const isIn = has(state) || (await addWay(its, memory, state, await aBrowser({ by: state.me.way, may, until: today() + STAYS, day: day(), secret })).then(() => true, async () => has(await atTheirPlace(its, memory).catch(() => null)))); // when another computer was faster, it is in as well
      links.push(isIn ? linkForThem({ hub: its.place.hub.address, address: its.address, secret: "", window: secret }) : null);
    }
    return { may, links };
  }

  async function endAt(its: At, key: string): Promise<void> {
    const { place, own } = its;
    const there = await whoGetsIn(place, own.proof).catch(async (e: unknown) => ((await lookAt(place, own.proof)).version === null ? null : Promise.reject(e as Error)));
    const { proof } = await shows(key, its);
    if (!there) return; // nor do they get in there any more
    const line = there.ways.find((one) => one.proof === proof);
    if (line) await endWay(place, own.proof, line.way, false);
    await inOrder(its, memory, { without: line?.way ?? "" }).catch(() => null); // the map gets a new key, when they look after its list. Otherwise the next one who does gives it that
  }

  async function end(key: string): Promise<{ but: string | null }> {
    await list.isLeaving(key); // first. So when something breaks off after this, the next look goes on with it, whatever the hub says by then
    await forgetIts(key, hub); // and now the page there knows it
    let but: string | null = null;
    await sideBySide((await list.whole())?.maps ?? [], async ({ address, name }) => {
      await at(address).then((its) => endAt(its, key)).catch((e: unknown) => void (but ??= `It still gets in at "${name}". ${whyIn(e)}`));
    });
    if (but === null) await list.disconnect(key);
    return { but };
  }

  async function inStep(looks: Looks, { isNew = false, all: read }: { isNew?: boolean; all?: List | null } = {}): Promise<void> {
    const all = read ?? (await list.whole());
    if (!all?.browsers.length) return;
    const here: { browser: Connected; its: Its }[] = [];
    for (const browser of all.browsers) {
      const its = browser.isLeaving ? null : await itsList(browser.key, hub);
      if (its && its.came >= today() - STAYS) here.push({ browser, its });
      else await end(browser.key); // somebody has disconnected it there, or it hasn't come for thirty days
    }
    if (!here.length) return;

    const maps = all.maps.toReversed(); // as on their own list: the last one that was sent first
    const itsMap = ({ maps }: Its, address: string) => maps.find((one) => one.address === address);
    const isWrong = ({ address, hub: other }: Kept) => {
      const may = looks.get(address) ?? null;
      const isAway = other !== undefined && other !== hub.address; // the page of a browser can ask only its own hub. So at another one its last day moves only when somebody opens the map
      return may !== null && (isNew || isAway || here.some(({ its }) => !itsMap(its, address)?.link || itsMap(its, address)?.may !== (may & ASKING)));
    };
    const browsers = here.map(({ browser }) => browser);
    const got = new Map<string, Awaited<ReturnType<typeof letIn>>>();
    await sideBySide(maps.filter(isWrong), async ({ address }) => {
      got.set(address, await letIn(await at(address), browsers).catch(() => ({ may: (looks.get(address) ?? 0) & ASKING, links: browsers.map(() => null) })));
    });
    if (got.size) {
      const now = (await list.whole())?.browsers ?? []; // another computer can have disconnected one in the meantime, and at these maps it wasn't in yet
      const isOut = ({ key }: Connected) => !now.some((one) => one.key === key && !one.isLeaving);
      for (const { key } of browsers.filter(isOut)) await sideBySide([...got.keys()], async (address) => endAt(await at(address), key).catch(() => {})); // otherwise its last day ends it there
    }
    const asItIsNow = (its: Its, nth: number): Its => {
      const now = maps.flatMap(({ address, name }): ItsMap[] => {
        if (looks.get(address) === null) return [];
        const [before, them] = [itsMap(its, address), got.get(address)];
        if (them === undefined) return before ? [{ ...before, name }] : [];
        return them ? [{ address, name, may: them.may, link: them.links[nth]! }] : [];
      });
      return JSON.stringify(now) === JSON.stringify(its.maps) ? its : { ...its, maps: now };
    };
    await Promise.all(here.map(({ browser, its }, nth) => asItIsNow(its, nth) !== its && changeIts(browser.key, hub, (now) => now && asItIsNow(now, nth))));
  }

  const idOf = ({ key }: Connected) => listName(key);
  const isFull = async () => (((await list.whole())?.browsers.length ?? 0) < MOST ? null : "Five browsers are connected already. Disconnect one that you don't need any more, and there is room again.");
  return {
    async all() {
      await inStep(new Map());
      return Promise.all(((await list.whole())?.browsers ?? []).map(async (one) => ({ id: await idOf(one), name: one.name, day: one.day, came: one.isLeaving ? null : ((await itsList(one.key, hub))?.came ?? null) })));
    },
    isFull,
    async connect(browser) {
      const all = await list.whole();
      const why = all?.browsers.some(({ key }) => key === browser.key) ? null : await isFull(); // it stands there already when connecting it has broken off in the middle
      if (why) throw new Error(why);
      await list.connect(browser);
      await changeIts(browser.key, hub, (its) => its ?? { name: browser.name, day: browser.day, came: today(), maps: [], more: {} }); // now the page there knows that it is in, and its maps come one after the other
      await inStep(new Map((all?.maps ?? []).map(({ address }) => [address, ASKING])));
    },
    async disconnect(id) {
      for (const one of (await list.whole())?.browsers ?? []) if ((await idOf(one)) === id) return end(one.key);
      return { but: null };
    },
    inStep,
  };
}
