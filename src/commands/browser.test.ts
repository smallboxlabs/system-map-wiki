// Which program opens an address in somebody's browser. None is started here, or a window would open with every test.

import { expect, test } from "vitest";
import { inTheirBrowser, starterOn } from "./browser.ts";

test("each system has a program that opens an address in the browser that somebody has chosen, and on Windows it is said with its whole way [system-map: parts/commands]", () => {
  // Windows looks for a name in the folder where somebody stands first, and somebody else can have put one there
  expect(starterOn("win32", "D:\\Windows")).toEqual(["D:\\Windows\\System32\\rundll32.exe", "url.dll,FileProtocolHandler"]);
  expect(starterOn("darwin")).toEqual(["/usr/bin/open"]);
  expect(starterOn("linux")).toEqual(["xdg-open"]);
});

test("it takes only an address of this computer, so no key gets into a command line by mistake", async () => {
  for (const address of ["https://hub.example/6Tn4GkBybTYQUi2Vr2ZREa#4hA3gDjHv5HPTZp6xE1aLT", "http://127.0.0.1:4747/x#4hA3gDjHv5HPTZp6xE1aLT", "http://127.0.0.1:4747/x & calc", "file:///etc/passwd", ""])
    await expect(inTheirBrowser(address), address).rejects.toThrow("This isn't an address to start a browser with.");
});
