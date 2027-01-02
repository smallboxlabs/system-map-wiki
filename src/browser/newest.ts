// Many have this page open for days. When the wiki, or the hub, has become a newer one in the meantime, another page is given out at its address, and this one makes
// room for it: an older page could ask for something that isn't there any more.

/** What the page before this one has left here: for which one it has made room, and where somebody was. */
type Left = { for: string; at: [x: number, y: number][] };
const inMemory = () => (window.history.state ?? {}) as { left?: Left };
const { left } = inMemory();
if (left) window.history.replaceState({ ...inMemory(), left: undefined }, ""); // whoever loads the page themselves begins at the top again

/** The files of a page. Their names change with what is in them. */
const filesOf = (names: Iterable<string>) => [...new Set(names)].sort().join(" ");
const ITS = filesOf([...document.querySelectorAll('script[src^="/assets/"], link[href^="/assets/"]')].map((its) => its.getAttribute("src") ?? its.getAttribute("href")!));
const TITLE = `<title>${document.title}</title>`;
let there = ITS;

/**
 * Is a newer page given out here by now? When nobody answers, or something else does, such as a login in front of the wiki, this one stays. So it does when it has come
 * from making room for that same one: then something on the way still gives out the older one.
 */
export async function isOlder(): Promise<boolean> {
  try {
    const page = await (await fetch(window.location.pathname, { cache: "no-store", signal: AbortSignal.timeout(20_000) })).text();
    there = filesOf([...page.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(([, name]) => name!));
    return page.includes(TITLE) && there !== ITS && there !== left?.for;
  } catch {
    return false;
  }
}

const AN_HOUR = 60 * 60_000;
let asked = Date.now(); // when this page has come, or has asked last
/** At the hub a page asks for a newer one once in an hour, when somebody is there. A wiki says by itself that it was started again. */
export function isDue(): boolean {
  if (Date.now() - asked < AN_HOUR) return false;
  asked = Date.now();
  return true;
}

/** Everything that can be moved up and down, or to the side. */
const PLACES = ["html", ".left", ".picture", "article"];

/** The newer page comes, at the same address. */
export function makeRoom(): void {
  const at = PLACES.map((its): Left["at"][number] => {
    const place = document.querySelector(its);
    return [place?.scrollLeft ?? 0, place?.scrollTop ?? 0];
  });
  window.history.replaceState({ ...inMemory(), left: { for: there, at } satisfies Left }, "");
  window.location.reload();
}
/** And everybody is where they were. */
export const whereTheyWere = (): void => left?.at.forEach((at, nth) => document.querySelector(PLACES[nth]!)?.scrollTo(...at));
