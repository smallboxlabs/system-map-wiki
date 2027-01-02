// All maps of somebody, in a browser: one that a computer of theirs has let in, such as the one on their phone, or the only one that they have. It stands on the
// hub, at an address where no map ever opens, because a key lies here. The hub knows neither whose maps these are nor what they are called.

import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/newsreader/wght.css";
import "./style.css";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { dayInWords, nameIn } from "../core/index.ts";
import { aNewBrowser, type Asked, dayOn, forgetIts, hasCome, type Hidden, isStillThere, type Its, lookAtEach, myMaps, type No, nobodyWaits } from "../links/index.ts";
import { Does, Line, Part } from "./asking.tsx";
import { whileInSight } from "./in-sight.ts";
import { forgetHere, keepHere, type Waiting } from "./kept.ts";
import { Invited, IsIt, Out, Theirs } from "./my-own.tsx";
import { isDue, isOlder, makeRoom } from "./newest.ts";
import { keyboardTo } from "./sight.ts";
import { clearAddress, ClosedMap, type Goes, HERE, ITS_NAME, type Now, OnAnIPhone, OneMap, whatStandsHere, whyIn } from "./this-browser.tsx";

const hasTyped = () => [...document.querySelectorAll("input")].some((its) => its.value);

function Mine() {
  const [now, setNow] = useState<Now>({ is: "nothing yet" });
  const place = useRef<HTMLHeadingElement>(null);
  const goes: Goes = (next) => (setNow(next), keyboardTo(place.current)); // what was clicked is gone
  useEffect(() => {
    const begins = async () => setNow(await whatStandsHere());
    void begins();
    window.addEventListener("hashchange", begins); // a link was opened in a window in which this page stood already
    return () => window.removeEventListener("hashchange", begins);
  }, []);
  // whoever comes back gets the newest page, unless they have typed something here
  useEffect(() => {
    if (now.is !== "back") return whileInSight(async () => (!hasTyped() && isDue() && (await isOlder()) && makeRoom(), "same"), { soon: 60_000 });
  }, [now.is]);
  return (
    <>
      <h1 ref={place} tabIndex={-1}>
        {now.is === "invited" ? "An invitation" : "Your maps"}
      </h1>
      {now.is === "out" && <Out says={now.says} wants={now.wants ?? null} goes={goes} />}
      {now.is === "asked" && <Connect open={now.open} goes={goes} />}
      {now.is === "invited" && <Invited link={now.link} its={now.its} says={now.says} goes={goes} />}
      {now.is === "back" && <IsIt its={now.its} typed={now.typed} goes={goes} />}
      {now.is === "mine" && <Theirs its={now.its} says={now.says} goes={goes} />}
      {now.is === "in" && (now.its.waits ? <Waits own={now.its.key} its={now.its.waits} goes={goes} /> : <Maps own={now.its.key} says={now.isAgain ? IS_CONNECTED : (now.says ?? "")} goes={goes} />)}
    </>
  );
}

/* ---------- a computer of theirs lets this browser in ---------- */

const GOOD_FOR = 10 * 60_000;
const NOT_KEPT = "This browser keeps no key, so it can't be connected. In a private window that is so. Open the link in an ordinary one.";
const USED = "Somebody has used this code already, and it is good only once. When that wasn't you, somebody else has seen it. Type no number on your computer then, and make a new code there.";

function Connect({ open, goes }: { open: string; goes: Goes }) {
  const connects = async (): Promise<{ next: Now } | No> => {
    try {
      const { key, number, comes } = await aNewBrowser(HERE, open, ITS_NAME);
      const its = { key, waits: { open, number, until: Date.now() + GOOD_FOR } };
      if (!(await keepHere(its).then(() => true, () => false))) return { cannot: NOT_KEPT }; // so nobody is connected who forgets it again at once
      const isIn = await comes().catch(async (e: unknown) => (await forgetHere(), Promise.reject(e as Error)));
      clearAddress(); // from now on it is good for nothing
      if (isIn) return { next: { is: "in", its } };
      await forgetHere();
      return { next: { is: "out", says: USED } };
    } catch (e) {
      return { cannot: whyIn(e) };
    }
  };
  return (
    <>
      <p>Connect this browser, and all of your maps stand here: the ones that you have sent, and those at which others have let you in. You can read and ask here, and nothing else.</p>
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

type AtAMap = { number: number | null; asked: Asked | null; waits: { counts: number } | null; signIn: string | null } | null;
const SOON = 15_000;
const MOST_AT_ONCE = 40; // the hub says no to more than fifty requests in ten seconds

const IS_CONNECTED = "This browser is connected already. For another code, disconnect it first.";

function Maps({ own, says, goes }: { own: Hidden; says: string; goes: Goes }) {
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
  const days = [...there.values()].flatMap((at) => at?.waits?.counts ?? []);
  return (
    <>
      {days.length > 0 && <AnotherWaits from={Math.min(...days)} />}
      <p role="status">{trouble || says}</p>
      {its && (its.maps.length ? <ul className="maps">{its.maps.map(({ address, name, link }) => <ItsMap key={address} name={name} link={link} there={there.get(address)} />)}</ul> : <p>There is no map yet. What you send from your computer stands here at once, and so does every map at which somebody lets you in.</p>)}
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

/** Somebody has asked for another spare key. Only they can know whether they were that themselves, so it stands here for as long as it waits. */
const AnotherWaits = ({ from }: { from: number }) => (
  <div className="waits">
    <p>
      <b>
        Another spare key of yours counts {hasCome(from) ? "since" : "from"} {dayInWords(dayOn(from))}.
      </b>{" "}
      {hasCome(from) && "Type it once in the window for your key, and the one from before opens nothing any more. "}
      If you haven't asked for it, somebody else has your key. Then lock them out now, with the spare key that you have. For that, type this on a computer of yours: <Line says="me" />
    </p>
  </div>
);

function ItsMap({ name, link, there }: { name: string; link: string | null; there: AtAMap | undefined }) {
  if (link && there !== null) return <OneMap name={name} asked={there?.asked} signIn={there?.signIn} opens={async () => link} />;
  return (
    <ClosedMap name={name}>
      <span>It doesn't open here right now. When you look at your maps on your computer, it does again.</span>
    </ClosedMap>
  );
}

createRoot(document.getElementById("app")!).render(
  <main className="alone">
    <Mine />
  </main>,
);
