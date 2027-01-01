// Whoever has found a computer or a phone has the key that lies on it. So they can read the list that belongs to it, and write it anew with a program of their own.

import { expect } from "vitest";
import type { Hub } from "./a-hub.ts";
import { type Key, listName, theirs } from "../src/links/keys.ts";
import { lock, unlock } from "../src/links/lock.ts";

export type ItsList = Record<string, unknown> & { number: number; maps: Record<string, unknown>[] };

/** "makes" gets what stands there now, and says what stands there next. Null: they take it away. "asText" is how their program writes it down. */
export async function writesOnTheList(hub: Hub, own: Key, makes: (list: ItsList) => object | string | null, asText: (list: object) => string = JSON.stringify): Promise<void> {
  const { address, key, proof } = await theirs(own, "lists", await listName(own));
  const opened = await unlock(new Uint8Array(hub.there.get(`lists/${address}`)!.locked), key);
  if ("cannot" in opened) throw new Error(opened.cannot);
  const list = JSON.parse(opened.text) as ItsList;
  const next = makes(list);
  const body = typeof next === "string" ? new TextEncoder().encode(next) : next && (await lock(asText({ ...next, number: list.number + 1 }), key));
  const answer = await fetch(`${hub.address}/api/lists/${address}`, { method: body ? "PUT" : "DELETE", headers: { Authorization: `Bearer ${proof}` }, ...(body && { body: body as Uint8Array<ArrayBuffer> }) });
  expect(answer.status).toBe(200);
}
