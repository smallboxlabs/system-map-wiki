// Somebody's own key, as it stands in one file in their home folder. Whoever finds the file reads there what it is.

import { byChance, inBytes, OWN } from "./letters.ts";
import { HUB } from "./link.ts";
import type { No } from "./lock.ts";
import type { Hub } from "./hub.ts";
import type { KeysHere, Moving, Step } from "./another-key.ts";
import { isKept, isNumber } from "./packets.ts";
import { newSpare, onPaper, ownFrom, signerOf } from "./spare.ts";

const WHAT = "This is your own key for System Map Wiki, for this computer. With it you change the maps that you have sent, and take them back. Whoever else has it can do the same, so show it to nobody. Your spare key, another computer of yours, and what to do when one is lost: npx system-map-wiki me";

export const newKey = (): string => byChance(OWN);
export const isKey = (x: unknown): x is string => typeof x === "string" && inBytes(x, OWN) !== null;

/** "hub" is the address of a hub of their own. It stands beside the key, so nothing goes to another one by mistake. */
export const textOfKey = (key: string, hub?: string): string => `${JSON.stringify({ "what this is": WHAT, key, hub }, null, 2)}\n`;

/**
 * What stands in that file besides the key: which one it is of those that the spare key makes, the half with which a hub checks what that one signs, and the
 * spare key itself, as it stands on paper, until somebody has written it down. "next" is another spare key that waits for its day, and it stands there just as
 * long. "moving" is there while their places go from one key to another one.
 */
export type More = { nth?: number | undefined; signer?: string | undefined; spare?: string | undefined; next?: string | undefined; moving?: Moving<string> | null | undefined };

/** The same file, with something else in it. Whatever somebody has written beside the key stays. */
export function changedKey(text: string, { key, ...more }: More & { key?: string }): string {
  const { "what this is": _, ...before } = JSON.parse(text.replace(/^\uFEFF/, "")) as Record<string, unknown>;
  const inTheFile = ({ from: { own, signer }, signs }: Step<string>) => ({ key: own, signer, signs });
  const moving = more.moving && { ...inTheFile(more.moving), earlier: more.moving.earlier?.map(inTheFile), older: more.moving.older, since: more.moving.since };
  const changes = Object.fromEntries(Object.entries({ ...more, ...("moving" in more && { moving: moving ?? undefined }) }));
  return `${JSON.stringify({ "what this is": WHAT, ...before, ...(key && { key }), ...changes }, null, 2)}\n`;
}

/** A key for somebody who hasn't got one, with its spare key. */
export async function textOfNewKey(hub?: string): Promise<string> {
  const spare = newSpare();
  return changedKey(textOfKey(await ownFrom(spare, 1), hub), { nth: 1, signer: await signerOf(spare), spare: await onPaper(spare) });
}

/** The key as it goes along with everything that is asked. */
export const keysIn = ({ key, nth, signer }: Pick<OwnKey, "key" | "nth" | "signer">): KeysHere<string> => ({ own: key, nth, signer });

const inIt = (its: unknown) => (typeof its === "object" && its !== null ? its : {}) as Record<string, unknown>;
function stepIn(its: unknown): Step<string> | undefined {
  const { key, signer, signs } = inIt(its);
  const isOne = isKey(key) && typeof signs === "object" && signs !== null && Object.values(signs).every((sign) => typeof sign === "string");
  return isOne ? { from: { own: key, signer: typeof signer === "string" ? signer : undefined }, signs: signs as Record<string, string> } : undefined;
}
function movingIn(its: unknown): Moving<string> | undefined {
  const [last, { earlier, older, since }] = [stepIn(its), inIt(its)];
  const before = Array.isArray(earlier) ? earlier.map(stepIn) : [];
  const isARow = before.every((step) => step !== undefined); // each of them leads to the next, so with one missing none of them leads anywhere
  return last && { ...last, ...(before.length && isARow && { earlier: before as Step<string>[] }), ...(Array.isArray(older) && { older: older.filter(isKept) }), ...(isNumber(since) && { since }) };
}

export type OwnKey = { key: string; hub: Hub } & Omit<More, "moving"> & { moving?: Moving<string> | undefined };
/** The key, and which hub it is for. When that one asks for a pass, somebody writes it beside the key, as "pass". */
export function readKey(text: string): OwnKey | No {
  let said: unknown;
  try {
    said = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    said = null;
  }
  const { key, hub = HUB, pass, nth, signer, spare, next, moving } = (typeof said === "object" && said !== null ? said : {}) as Record<string, unknown>;
  if (!isKey(key)) return { cannot: "There is no key in it that System Map Wiki could have made." };
  const address = typeof hub === "string" ? /^(https:\/\/[^/\s]+|http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?)\/?$/.exec(hub)?.[1] : undefined;
  if (!address) return { cannot: `"hub" is the address of your own hub, such as "https://maps.our-team.example", with nothing behind it.` };
  if (pass !== undefined && (typeof pass !== "string" || !/^[\x21-\x7e]+$/.test(pass))) return { cannot: `"pass" is what your hub asks for, in letters without a space.` };
  return {
    key, hub: { address, pass },
    ...(Number.isSafeInteger(nth) && { nth: nth as number }),
    ...(typeof signer === "string" && { signer }),
    ...(typeof spare === "string" && { spare }),
    ...(typeof next === "string" && { next }),
    ...(movingIn(moving) && { moving: movingIn(moving) }),
  };
}
