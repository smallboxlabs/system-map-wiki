// All maps of somebody, in a browser that they have connected, such as the one on their phone. It stands on the hub, at an address where no map ever opens,
// because the key of this browser lies here. The hub knows neither whose maps these are nor what they are called.

import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/newsreader/wght.css";
import "./style.css";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { dayInWords, nameIn } from "../core/index.ts";
import { aNewBrowser, type Asked, forgetIts, type Hidden, isStillThere, type Its, type ItsMap, lookAtEach, myMaps, nobodyWaits, toConnect, whatItIs } from "../links/index.ts";
import { Does, Line, type No, Part, Typed } from "./asking.tsx";
import { whileInSight } from "./in-sight.ts";
import { forgetHere, keepHere, type Kept, keptHere, type Waiting } from "./kept.ts";
import { keyboardTo } from "./sight.ts";

const HERE = { address: window.location.origin };
const whyIn = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** What stands here: nothing yet, how to connect this browser, the button for that, or everything that its key opens. "isAgain": it is connected already, and somebody has opened one more code. */
type Now = { is: "nothing yet" } | { is: "out"; says?: string } | { is: "asked"; open: string } | { is: "in"; its: Kept; isAgain?: boolean };
type Goes = (now: Now) => void;

function Mine() {
  const [now, setNow] = useState<Now>({ is: "nothing yet" });
  const place = useRef<HTMLHeadingElement>(null);
  const goes: Goes = (next) => (setNow(next), keyboardTo(place.current)); // what was clicked is gone
  useEffect(() => {
    const begins = async () => {
      const [its, open] = [await keptHere(), toConnect(window.location.hash)];
      const isAnother = open !== null && its?.waits !== undefined && its.waits.open !== open; // they have made a new code, and this browser still waits with the old one
      if (its && !isAnother) return setNow({ is: "in", its, isAgain: open !== null && !its.waits });
      if (isAnother) await forgetHere();
      setNow(open ? { is: "asked", open } : { is: "out" });
    };
    void begins();
    window.addEventListener("hashchange", begins); // the link was opened in a window in which this page stood already
    return () => window.removeEventListener("hashchange", begins);
  }, []);
  return (
    <>
      <h1 ref={place} tabIndex={-1}>
        Your maps
      </h1>
      {now.is === "out" && <Out says={now.says} goes={goes} />}
      {now.is === "asked" && <Connect open={now.open} goes={goes} />}
      {now.is === "in" && (now.its.waits ? <Waits own={now.its.key} its={now.its.waits} goes={goes} /> : <Maps own={now.its.key} isAgain={now.isAgain === true} goes={goes} />)}
    </>
  );
}

/* ---------- this browser isn't connected ---------- */

const WHAT = "all of your maps stand here: the ones that you have sent, and those at which others have let you in.";

function Out({ says, goes }: { says: string | undefined; goes: Goes }) {
  const look = async (pasted: string): Promise<{ open: string } | No> => {
    const open = toConnect(pasted);
    return open ? { open } : { cannot: "That isn't the link which your computer shows. All of it is needed, also what stands behind the #." };
  };
  return (
    <>
      <div role="status">{says && <p>{says}</p>}</div>
      <p>When you connect this browser, {WHAT}</p>
      <p>
        Type this in a terminal on your computer, and open "Your phone, and other browsers" there: <Line says="me" />
      </p>
      <Typed label="Then scan the code that you see, or paste its link here" does="Go on" ask={look} then={({ open }) => goes({ is: "asked", open })} />
    </>
  );
}

/** As Apple says it: Safari forgets what a page has kept when nobody has opened it for seven days, and a page on the home screen keeps it. */
const isAnIPhone = / on an iP/.test(whatItIs(navigator.userAgent, navigator.maxTouchPoints > 1));
const isOnTheHomeScreen = matchMedia("(display-mode: standalone)").matches;
const OnAnIPhone = ({ children }: { children: ReactNode }) => (isAnIPhone && !isOnTheHomeScreen ? <p className="quiet">{children}</p> : null);

const GOOD_FOR = 10 * 60_000;
const NOT_KEPT = "This browser keeps no key, so it can't be connected. In a private window that is so. Open the link in an ordinary one.";
const USED = "Somebody has used this code already, and it is good only once. When that wasn't you, somebody else has seen it. Type no number on your computer then, and make a new code there.";

function Connect({ open, goes }: { open: string; goes: Goes }) {
  const connects = async (): Promise<{ next: Now } | No> => {
    try {
      const { key, number, comes } = await aNewBrowser(HERE, open, whatItIs(navigator.userAgent, navigator.maxTouchPoints > 1));
      const its = { key, waits: { open, number, until: Date.now() + GOOD_FOR } };
      if (!(await keepHere(its).then(() => true, () => false))) return { cannot: NOT_KEPT }; // so nobody is connected who forgets it again at once
      const isIn = await comes().catch(async (e: unknown) => (await forgetHere(), Promise.reject(e as Error)));
      window.history.replaceState(null, "", window.location.pathname); // from now on it is good for nothing
      if (isIn) return { next: { is: "in", its } };
      await forgetHere();
      return { next: { is: "out", says: USED } };
    } catch (e) {
      return { cannot: whyIn(e) };
    }
  };
  return (
    <>
      <p>Connect this browser, and {WHAT} You can read and ask here, and nothing else.</p>
      <p>Do that only with a code from your own computer, and only in a browser that nobody else uses.</p>
      <OnAnIPhone>An iPhone forgets this page when you haven't opened it for seven days, and then you connect it again. On your home screen it stays. For that, tap Share and "Add to Home Screen" now, and connect it there.</OnAnIPhone>
      <Does does="Connect this browser" ask={connects} then={({ next }) => goes(next)} />
    </>
  );
}

const EVERY = 2_000;
const OVER = "This code isn't good any more. Make a new one on your computer.";

/** The number stands here until their computer has let this browser in, or until nobody waits for it there any more. */
function Waits({ own, its: { open, number, until }, goes }: { own: Hidden; its: Waiting; goes: Goes }) {
  const [isIn, setIsIn] = useState(false);
  const [trouble, setTrouble] = useState("");
  useEffect(() => {
    let [timer, isGone] = [0, false];
    const look = async () => {
      try {
        const [isThere, mine] = [await isStillThere(HERE, open), await myMaps(own, HERE)]; // in this order: their computer goes from there when everything is done
        if (isGone) return;
        if (mine) {
          await keepHere({ key: own });
          if (!isThere || Date.now() > until) return goes({ is: "in", its: { key: own } });
          setIsIn(true);
        } else if (!isThere || Date.now() > until) {
          await nobodyWaits(HERE, open).catch(() => {});
          await forgetHere();
          return goes({ is: "out", says: OVER });
        }
        setTrouble("");
      } catch (e) {
        setTrouble(whyIn(e)); // the number stays good
      }
      timer = window.setTimeout(look, EVERY);
    };
    timer = window.setTimeout(look, EVERY);
    return () => ((isGone = true), clearTimeout(timer));
  }, []);
  if (isIn) return <p role="status">This browser is connected. Your maps are on their way.</p>;
  return (
    <>
      <p>Type this number on your computer, in the window with the code:</p>
      <p className="key number">
        <code>
          {number.slice(0, 3)} {number.slice(3)}
        </code>
      </p>
      <p>Only that window asks for it. Tell it to nobody.</p>
      <p role="status">{trouble}</p>
    </>
  );
}

/* ---------- their maps ---------- */

type AtAMap = { number: number | null; asked: Asked | null } | null;
const SOON = 15_000;
const MOST_AT_ONCE = 40; // the hub says no to more than fifty requests in ten seconds

function Maps({ own, isAgain, goes }: { own: Hidden; isAgain: boolean; goes: Goes }) {
  const [its, setIts] = useState<Its | null>(null);
  const [there, setThere] = useState<ReadonlyMap<string, AtAMap>>(new Map());
  const [trouble, setTrouble] = useState("");
  useEffect(() => {
    const seen = new Map<string, string>();
    let from = 0;
    return whileInSight(
      async () => {
        try {
          const now = await myMaps(own, HERE);
          if (!now) {
            await forgetHere();
            goes({ is: "out", says: "This browser isn't connected any more." });
            return "over";
          }
          setIts(now);
          setTrouble("");
          let isNew = false;
          const maps = now.maps.slice(from, from + MOST_AT_ONCE);
          from = from + MOST_AT_ONCE < now.maps.length ? from + MOST_AT_ONCE : 0;
          await lookAtEach(own, HERE, { ...now, maps }, (address, at) => {
            isNew ||= seen.has(address) && seen.get(address) !== JSON.stringify(at);
            seen.set(address, JSON.stringify(at));
            setThere((all) => new Map(all).set(address, at));
          });
          return isNew ? "new" : "same";
        } catch (e) {
          setTrouble(whyIn(e)); // what stood here stays
          return "same";
        }
      },
      { soon: SOON },
    );
  }, []);

  const ends = async (): Promise<object | No> => {
    try {
      await forgetIts(own, HERE);
      await forgetHere();
      return {};
    } catch (e) {
      return { cannot: whyIn(e) };
    }
  };
  return (
    <>
      <p role="status">{trouble || (isAgain && "This browser is connected already. For another code, disconnect it first.")}</p>
      {its && (its.maps.length ? <ul className="maps">{its.maps.map((one) => <OneMap key={one.address} its={one} there={there.get(one.address)} />)}</ul> : <p>There is no map yet. What you send from your computer stands here at once, and so does every map at which somebody lets you in.</p>)}
      {its && (
        <Part title="This browser">
          <p>
            Your computer calls it "{nameIn(its.name)}", and you have connected it on {dayInWords(its.day)}. It can read and ask, and nothing else. When it hasn't come for thirty days, it isn't connected any more.
          </p>
          <OnAnIPhone>An iPhone forgets this page when you haven't opened it for seven days. On your home screen it stays, but there you connect it once more.</OnAnIPhone>
          <Does does="Disconnect it" ask={ends} then={() => goes({ is: "out", says: "This browser is disconnected, and has forgotten its key." })} />
        </Part>
      )}
    </>
  );
}

const talk = ({ questions, fresh }: Asked) => [questions && `${questions} ${questions === 1 ? "question" : "questions"}`, fresh && `${fresh} new`].filter(Boolean).join(", ");

/** The whole line is a button, and no link: whoever keeps a finger on a link gives it away with everything that is in it. */
function OneMap({ its: { name, link }, there }: { its: ItsMap; there: AtAMap | undefined }) {
  if (!link || there === null)
    return (
      <li>
        <b>{nameIn(name)}</b>
        <span>It doesn't open here right now. When you look at your maps on your computer, it does again.</span>
      </li>
    );
  return (
    <li>
      <button onClick={() => window.location.assign(link)}>
        <b>{nameIn(name)}</b>
        {there?.asked && <span className={there.asked.fresh ? "new" : ""}>{talk(there.asked)}</span>}
      </button>
    </li>
  );
}

createRoot(document.getElementById("app")!).render(
  <main className="alone">
    <Mine />
  </main>,
);
