// How a page asks the app that has opened it, for one visit. As soon as that is over, nothing answers any more.

import type { No } from "./asking.tsx";

/** Only the browser that was led here has it. It stands behind the #, so it is in nothing that the browser asks for. */
const ITS_KEY = { Authorization: `Bearer ${location.hash.slice(1)}` };

export async function asks<Its extends object>(deed: string, said: object = {}): Promise<Its | No> {
  try {
    const answer = await fetch(`/you/${deed}`, { method: "POST", cache: "no-store", headers: { ...ITS_KEY, "Content-Type": "application/json" }, body: JSON.stringify(said) });
    return (await answer.json()) as Its | No;
  } catch {
    return { cannot: "This window is over." };
  }
}

/** The app sees by this that the page is still open, and the page that the app is still there. */
export async function untilItIsOver(): Promise<void> {
  try {
    const { ok, body } = await fetch("/you/here", { cache: "no-store", headers: ITS_KEY });
    const reads = ok ? body!.getReader() : null;
    while (reads && !(await reads.read()).done);
  } catch {
    // the app has gone, and that is what this waits for
  }
}
