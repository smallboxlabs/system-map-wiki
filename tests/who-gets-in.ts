// Who gets in at a map in the hub of the tests, and which lines there can be on its list: docs/links.md, "Who gets in". The real hub has the same rules, and a
// repository of its own. It is tried there with this app, so when the two differ somebody hears of it.

const LETTERS = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export const NAME = `[${LETTERS}]{22}`;

export const MAY = { read: 1, ask: 2, change: 4, link: 8, invite: 16, delete: 32, manage: 64, own: 128, clear: 256 };
export const ALL = 511;
const STRONG = MAY.invite | MAY.delete | MAY.manage;
const CHANGING = MAY.read | MAY.ask | MAY.change | MAY.clear;
const LOOKING_AFTER = CHANGING | MAY.link | MAY.invite | MAY.manage;

/** One way in to a map, as it was sent. */
export type Line = { way: string; kind: string; belongs: string; by: string; proof: string; may: number; until: number | null; box: string; card: string; place?: string | null; name?: string | null; guard?: string | null; waits?: string | null; counts?: number | null };
/**
 * As it stands on the list: with which key its box is locked, with which change it came, and up to which number somebody has seen what was said. "was" is the
 * proof of the invitation that they have used, "answer" what they have left then, and "used" that invitation, when it led to a line that was there already. "moved" is what
 * they have left with every new key since. With a "guard" only their spare key puts another one there. Another guard that "waits" counts beside it from one day on.
 */
export type OnTheList = Line & { lock: number; came: number; seen: number; was?: string; answer?: string | null; used?: { way: string; by: string; card: string } | null; moved?: string[] | null; takes?: boolean };

/** Who comes: by which way, to whom that belongs, and what they may do. Whoever comes with an invitation may nothing yet. "gets" is what they would get. */
export type Who = { way: string; belongs: string; kind: string; may: number; gets: number; place: string | null; box: string; its: OnTheList | null };
/** At a map without a list everybody reads who knows its address. */
export const EVERYBODY: Who = { way: "", belongs: "", kind: "link", may: MAY.read, gets: 0, place: null, box: "", its: null };

export const holds = ({ until }: Line, today: number) => until === null || until >= today;

export function whoShows(ways: readonly OnTheList[], proof: string, today: number): Who | null {
  const way = ways.find((w) => w.proof === proof && holds(w, today));
  const whose = ways.find((w) => w.way === way?.belongs && holds(w, today));
  if (!way || !whose) return null;
  const [both, isOpen] = [way.may & whose.may, way.kind === "invitation"];
  const gets = isOpen && whose.may & MAY.invite ? both & (whose.kind === "owner" ? ALL : ~STRONG) : 0;
  return { way: way.way, belongs: way.belongs, kind: way.kind, may: isOpen ? 0 : both, gets, place: way.place ?? null, box: way.box, its: whose };
}

const has = (may: number, all: number) => (may & all) === all;
const hangsTogether = (may: number) => has(may, 1) && has(may, MAY.change) === has(may, MAY.clear) && (!(may & MAY.change) || has(may, CHANGING)) && (!(may & MAY.manage) || has(may, LOOKING_AFTER));

function isWhole({ way, belongs, by, proof, box, card, name, place, guard, waits, counts }: Line): boolean {
  if ([guard, waits].some((one) => one && !/^[0-9a-f]{64}$/.test(one)) || (waits ? !guard || !Number.isSafeInteger(counts) : counts != null)) return false;
  const areNames = [way, belongs, by, ...(place ? [place] : [])].every((its) => new RegExp(`^${NAME}$`).test(its));
  return areNames && /^[0-9a-f]{64}$/.test(proof) && box !== "" && box.length <= 4000 && card !== "" && card.length <= 2000 && (name ?? "").length <= 400;
}
function canBe(line: Line, today: number): boolean {
  const { way, kind, belongs, by, may, until, place, name } = line;
  const isShort = until !== null && until <= today + 8;
  if (!isWhole(line)) return false;
  if (kind === "invitation") return belongs === by && place !== by && isShort && !(may & MAY.own) && hangsTogether(may);
  if (place) return false; // only an invitation leads to the place of somebody
  if (kind === "person") return belongs === way && hangsTogether(may);
  if (kind === "owner") return belongs === way && may === ALL && until === null;
  if (name) return false; // nobody checks the name that somebody types at a link
  if (kind === "link") return belongs === way && [1, 3].includes(may);
  if (kind === "browser") return belongs === by && [1, 3].includes(may) && until !== null && until <= today + 31;
  return kind === "window" && belongs === by && has(may, 1) && (may & ~259) === 0 && isShort;
}

const canGive = (more: number, { kind, may }: Pick<Who, "kind" | "may">) => (more & ~may) === 0 && (kind === "owner" || !(more & (STRONG | MAY.own)));
const NEEDS: Record<string, number> = { link: MAY.link, invitation: MAY.invite, window: MAY.read, browser: MAY.read };

/** What somebody can't do who wants to add this line, or nothing, when they can. */
export function whyNotAdded(line: Line, who: Who, today: number): "" | "no right" | "no way in" {
  const right = NEEDS[line.kind];
  if (right && !(who.may & right)) return "no right";
  const isTheirs = right !== undefined && line.by === who.way && (!line.place || (who.may & MAY.manage) !== 0);
  return isTheirs && canGive(line.may, who) && canBe(line, today) ? "" : "no way in";
}

/** What a way in is never changes, and there is one owner. "proof" is the hash of what whoever sends the list has shown. */
export function isAList(next: readonly Line[], now: readonly OnTheList[], who: Pick<Who, "kind" | "may" | "way">, proof: string, today: number): boolean {
  const [owner, ...others] = next.filter((w) => w.kind === "owner");
  const areOnce = (["way", "proof"] as const).every((what) => new Set(next.map((w) => w[what])).size === next.length);
  if (!owner || others.length || next.length > 200 || !areOnce || next.filter((w) => w.kind === "person" && w.may & MAY.own).length > 1) return false;
  const [there, before] = [new Map(now.map((w) => [w.way, w])), now.find((w) => w.kind === "owner")];
  if (!before && owner.proof !== proof) return false;
  const isGiven = before !== undefined && before.way !== owner.way;
  const taker = there.get(owner.way);
  if (isGiven && !(who.kind === "owner" && taker?.kind === "person" && taker.may & MAY.own && taker.takes)) return false;
  return next.every((w) => {
    if (!next.some((its) => its.way === w.belongs) || !canBe(w, today)) return false;
    if (w.place && next.find((its) => its.way === w.place)?.kind !== "person") return false;
    const was = there.get(w.way);
    if (!was) return who.kind === "owner" || (w.by === who.way && w.kind !== "person" && canGive(w.may, who));
    const isOther = isGiven && (w === owner || (w.way === before.way && w.kind === "person"));
    const isTheSame = w.belongs === was.belongs && w.by === was.by && w.proof === was.proof && (w.place ?? null) === (was.place ?? null) && (w.kind === was.kind || isOther);
    return isTheSame && (w.kind === "owner" || canGive(w.may & ~was.may, who));
  });
}
