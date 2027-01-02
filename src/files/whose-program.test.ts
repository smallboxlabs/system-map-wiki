// Whose program has come to a door of this computer? Linux says it for every connection, and these tables are as it writes them.

import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, test } from "vitest";
import { isSomebodyElse } from "./index.ts";
import { whoseIn } from "./whose-program.ts";

const [DOOR, ANNAS, BENS] = [40_251, 50_000, 50_001]; // 9D3B, C350 and C351
const line = (local: string, remote: string, state: string, uid: number) => `   1: ${local} ${remote} ${state} 00000000:00000000 00:00000000 00000000 ${`${uid}`.padStart(5)}        0 31340 1 0000000000000000 20 4 30 10 -1`;
const TABLE = [
  "  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode",
  line("0100007F:9D3B", "00000000:0000", "0A", 1000), // the door itself
  line("0100007F:C350", "0100007F:9D3B", "01", 1000),
  line("0100007F:9D3B", "0100007F:C350", "01", 1000), // and how the door sees it
  line("0100007F:C351", "0100007F:9D3B", "01", 1001),
  line("0100007F:9D3B", "0100007F:C351", "01", 1000),
  line("0100007F:C351", "0100007F:1F90", "01", 0), // the same port, at another door
  "",
].join("\n");

describe("whose program has come [system-map: parts/files, arrows/open-the-wiki]", () => {
  test("it is the one that has made the connection, and not the one at whose door it has come", () => {
    expect([ANNAS, BENS, 50_002].map((from) => whoseIn(TABLE, { from, to: DOOR }))).toEqual([[1000], [1001], []]);
  });

  test("every line counts that fits, so nobody passes for somebody else with the same port at another address of this computer", () => {
    expect(whoseIn(TABLE + line("0200007F:C350", "0100007F:9D3B", "01", 1001), { from: ANNAS, to: DOOR })).toEqual([1000, 1001]);
    const LONG = "0000000000000000FFFF0000"; // in the table for the longer addresses
    expect(whoseIn(line(`${LONG}0100007F:C351`, `${LONG}0100007F:9D3B`, "01", 1001), { from: BENS, to: DOOR })).toEqual([1001]);
  });

  test("somebody's own program is nobody else, on every system", async () => {
    const door = createServer((asked, answer) => void answer.end(`${isSomebodyElse({ from: asked.socket.remotePort!, to: asked.socket.localPort! })}`)).listen(0, "127.0.0.1");
    await new Promise((done) => door.once("listening", done));
    expect(await (await fetch(`http://127.0.0.1:${(door.address() as AddressInfo).port}`)).text()).toBe("false");
    door.close();
  });
});
