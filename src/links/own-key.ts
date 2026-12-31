// Somebody's own key, as it stands in one file in their home folder. Whoever finds the file reads there what it is.

import { byChance, inBytes, OWN } from "./letters.ts";
import { HUB } from "./link.ts";
import type { No } from "./lock.ts";
import type { Hub } from "./hub.ts";

const WHAT = "This is your own key for System Map Wiki. With it you change the maps that you have sent, and take them back. Whoever else has it can do the same, so show it to nobody, and keep a copy in a safe place. For another computer of yours, copy this file to the same place there.";

export const newKey = (): string => byChance(OWN);
export const isKey = (x: unknown): x is string => typeof x === "string" && inBytes(x, OWN) !== null;

/** "hub" is the address of a hub of their own. It stands beside the key, so nothing goes to another one by mistake. */
export const textOfKey = (key: string, hub?: string): string => `${JSON.stringify({ "what this is": WHAT, key, hub }, null, 2)}\n`;

/** The key, and which hub it is for. When that one asks for a pass, somebody writes it beside the key, as "pass". */
export function readKey(text: string): { key: string; hub: Hub } | No {
  let said: unknown;
  try {
    said = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    said = null;
  }
  const { key, hub = HUB, pass } = (typeof said === "object" && said !== null ? said : {}) as Record<string, unknown>;
  if (!isKey(key)) return { cannot: "There is no key in it that System Map Wiki could have made." };
  const address = typeof hub === "string" ? /^(https:\/\/[^/\s]+|http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?)\/?$/.exec(hub)?.[1] : undefined;
  if (!address) return { cannot: `"hub" is the address of your own hub, such as "https://maps.our-team.example", with nothing behind it.` };
  if (pass !== undefined && (typeof pass !== "string" || !/^[\x21-\x7e]+$/.test(pass))) return { cannot: `"pass" is what your hub asks for, in letters without a space.` };
  return { key, hub: { address, pass } };
}
