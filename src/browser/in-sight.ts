// How often a page asks the hub what is new there, as long as somebody has it in front of them.

const AT_MOST_EVERY = 3_000;
const [A_WHILE, AN_HOUR] = [5 * 60_000, 60 * 60_000];

/** "new": something has happened there. "over": there is nothing to look at any more. */
export type Saw = "new" | "same" | "over";

/**
 * Others can ask and answer at any moment, so it looks every few seconds while somebody has the page in front of them. But every look is one more request to
 * the hub. When nothing has happened here for a while it looks seldom, and after an hour not at all, until somebody moves something here or comes back.
 */
export function whileInSight(look: () => Promise<Saw>, { soon = 5_000, seldom = 60_000 } = {}): () => void {
  let [last, sign, timer, isOver, isStopped] = [0, Date.now(), 0, false, false]; // "sign" is when something happened here last
  const waits = () => {
    clearTimeout(timer);
    const quiet = Date.now() - sign;
    if (!isStopped && !isOver && document.visibilityState === "visible" && quiet < AN_HOUR) timer = window.setTimeout(looks, quiet < A_WHILE ? soon : seldom);
  };
  const looks = async () => {
    clearTimeout(timer);
    last = Date.now();
    const its = await look();
    isOver = its === "over";
    if (its === "new") sign = Date.now();
    waits();
  };
  /** Somebody comes back to this window, or is online again. */
  const back = () => {
    if (document.visibilityState !== "visible") return clearTimeout(timer);
    sign = Date.now();
    if (Date.now() - last < AT_MOST_EVERY) waits();
    else void looks();
  };
  const moves = () => (Date.now() - sign < A_WHILE ? void (sign = Date.now()) : back());
  const all = [[document, "visibilitychange", back], [window, "focus", back], [window, "online", back], ...(["pointermove", "pointerdown", "wheel", "keydown"] as const).map((what) => [window, what, moves] as const)] as const;
  for (const [where, what, does] of all) where.addEventListener(what, does, { passive: true });
  void looks();
  return () => {
    isStopped = true;
    clearTimeout(timer);
    for (const [where, what, does] of all) where.removeEventListener(what, does);
  };
}
