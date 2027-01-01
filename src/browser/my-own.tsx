// The page with somebody's maps when they have only a browser. They open an invitation here, say yes, and their own key lies in this browser from then on. With
// their spare key they come back when the browser has forgotten it, and lock out one that they have lost.

import { Fragment, useEffect, useRef, useState } from "react";
import { dayInWords, nameIn } from "../core/index.ts";
import { ASKING, firstKey, type Found, goOnThere, type InABrowser, type Invitation, invitationInWords, isWrittenDown, letIn, type Link, linkTo, lockOthersOut, type Looked, type Moved, type No, readInvitation, sayYesThere, SHORT, toConnect, whatTheyCan, whenOver } from "../links/index.ts";
import { Does, Line, Part, Typed } from "./asking.tsx";
import { copyWords } from "./clipboard.ts";
import { whileInSight } from "./in-sight.ts";
import { forgetHere, keepHere, type Kept, keptHere } from "./kept.ts";
import { TheSpareKey, WithTheKey } from "./spare-key.tsx";
import { clearAddress, ClosedMap, type Goes, HERE, isOnTheHomeScreen, linkInto, mineWith, type Now, OnAnIPhone, OneMap, theInvitationIn, whatStandsHere, whyIn } from "./this-browser.tsx";
import { today } from "./today.ts";

/** What goes wrong stands under the button that has done it. */
const or = <Its extends object>(does: Promise<Its>): Promise<Its | No> => does.catch((e: unknown) => ({ cannot: whyIn(e) }));

/* ---------- an invitation ---------- */

const NOT_KEPT = "This browser keeps no key, so nobody can say yes in it. In a private window that is so. Open the link in an ordinary one.";
const theirMaps = (its: Kept): Now => ("mine" in its ? { is: "mine", its: its.mine } : { is: "in", its });

/** What it says, or where it leads: whoever has said yes to it already comes to the map with the same link. */
async function whatItOffers(link: Link, its: Kept | null): Promise<{ offers: Invitation } | { opens: string } | Now | No> {
  try {
    return { offers: await readInvitation(link, HERE) };
  } catch (e) {
    const opens = its && (await linkInto(link.address, its).catch(() => null));
    if (!opens) return { cannot: whyIn(e) };
    const hasToWrite = "mine" in its && its.mine.spare !== undefined; // their spare key still waits on the other page
    return isOnTheHomeScreen || hasToWrite ? theirMaps(its) : { opens };
  }
}

const ALREADY = "I have maps already";

export function Invited({ link, its, says, goes }: { link: Link; its: Kept | null; says: string | undefined; goes: Goes }) {
  const [what, setWhat] = useState<{ offers: Invitation } | No | null>(null);
  useEffect(() => {
    let isGone = false;
    setWhat(null);
    void whatItOffers(link, its).then((now) => {
      if (isGone) return;
      if ("opens" in now) return window.location.replace(now.opens);
      if ("is" in now) return goes(now);
      setWhat(now);
    });
    return () => void (isGone = true);
  }, [link, its]);

  const saysYes = async (): Promise<{ next: Now } | No> => {
    const kept = await keptHere();
    const key = kept && "mine" in kept ? kept.mine : await firstKey(); // it stays here also when something goes wrong now: the hub can have heard the yes all the same
    if (!(await keepHere({ mine: key }).then(() => true, () => false))) return { cannot: NOT_KEPT };
    return or(
      sayYesThere(link, key, HERE, today()).then(({ called, name }) => {
        clearAddress();
        return { next: { is: "mine", its: key, says: `You are on the list of "${nameIn(called)}" now, as "${nameIn(name)}". The map stands here from now on.` } };
      }),
    );
  };
  const back = its && <Does does="To your maps" isQuiet ask={async () => (clearAddress(), theirMaps(its))} then={goes} />;
  if (!what) return null;
  if ("cannot" in what)
    return (
      <>
        <p role="status">{what.cannot}</p>
        {back ?? (
          <Part title={ALREADY}>
            <p>When you have said yes in another browser, your spare key brings your maps here.</p>
            <Back goes={goes} />
          </Part>
        )}
      </>
    );
  const { offers } = what;
  const more = whatTheyCan(offers.may & ~ASKING);
  const inWords = (may: number) => invitationInWords({ ...offers, may, called: nameIn(offers.called), from: nameIn(offers.from), name: nameIn(offers.name) });
  const names = <p className="quiet">Somebody has typed these names, and nobody has checked them. So go on only when you know who has sent you this link.</p>;
  if (its && "key" in its)
    return (
      <>
        <p>{inWords(offers.may)}</p>
        {names}
        <p>
          A computer of yours has let this browser in, so only that one says yes for you. Type this in a terminal there, and paste the link of this invitation. Then the map stands here, too: <Line says="open" />
        </p>
        <CopyIt link={link} />
        {back}
      </>
    );
  return (
    <>
      <div role="status">{says && <p>{says}</p>}</div>
      <p>{inWords(offers.may & ASKING)}</p>
      {names}
      {more.length > 0 && (
        <p>
          It would also let you {more.join(" and ")}. In a browser nobody can do that. You get it when you say yes with System Map Wiki on your computer, or later, when you have it there.
        </p>
      )}
      <OnAnIPhone>An iPhone forgets this page when you haven't opened it for seven days, and your key with it. On your home screen it stays. For that, tap Share and "Add to Home Screen" now, and say yes there.</OnAnIPhone>
      <Does does="Say yes in this browser" ask={saysYes} then={({ next }) => goes(next)} />
      {back ?? (
        <Part title={ALREADY}>
          <p>Then say yes where they are, and all of them stay together.</p>
          <p>
            On your computer, type this in a terminal, and paste the link of this invitation: <Line says="open" />
          </p>
          <CopyIt link={link} />
          <p>In another browser, or on the home screen of your phone, paste the link there under "Another invitation". Or bring your maps here first, with the spare key from that browser:</p>
          <Back goes={goes} />
        </Part>
      )}
    </>
  );
}

function CopyIt({ link }: { link: Link }) {
  const [says, setSays] = useState("");
  const place = useRef<HTMLElement>(null);
  return (
    <div className="does">
      <button className="or" onClick={() => void copyWords(linkTo(link), place.current!).then((is) => setSays(is ? "Copied. It is good once, so give it to nobody else." : "This browser didn't copy it. Copy it from the message in which you have got it."))}>
        Copy the link
      </button>
      <code className="unseen" ref={place}>
        {linkTo(link)}
      </code>
      <p role="status">{says}</p>
    </div>
  );
}

/* ---------- with the spare key ---------- */

/** They type it where nothing of theirs lies yet. */
const Back = ({ goes }: { goes: Goes }) => <WithTheKey does="Go on" ask={(typed) => or(letIn(typed, HERE).then((its): Now => ({ is: "back", its, typed })))} then={goes} />;

const LOCKED = "Every other browser is locked out, also the one that you have lost.";
const A_NEW_ONE = " You have a new spare key, too. The one from before opens nothing any more, so write down the new one now.";

const MOST_NAMES = 10; // whoever has found a phone can have written thousands on a list
const namesOf = (maps: readonly Moved[]) => `${maps.slice(0, MOST_NAMES).map(({ name, address }) => `"${nameIn(name) || address.slice(0, SHORT)}"`).join(", ")}${maps.length > MOST_NAMES ? ` and ${maps.length - MOST_NAMES} more` : ""}`;
const stillIn = (maps: readonly Moved[]) => maps.filter(({ is }) => is === "not yet");

/** What they have to know about single maps, when all of them have got a new key. Nothing, when all of them stand here as before. */
function atSingleMaps(maps: readonly Moved[]): string {
  const [gone, given] = [maps.filter(({ is }) => is === "no way in"), maps.filter(({ is }) => is === "given up")];
  return [
    ...(gone.length ? [` You don't get in any more at ${namesOf(gone)}. When you haven't left there yourself, somebody has done that with your key, or whoever looks after the map has taken you off. They can invite you again.`] : []),
    ...(given.length ? [` For thirty days ${namesOf(given)} couldn't be given your new key, and isn't on this page any more. Tell whoever looks after it that they take you off the list, and invite you again.`] : []),
    ...maps.flatMap((one) => (one.is === "moved" && one.but !== undefined ? [` Something isn't right at ${namesOf([one])}: ${one.but}`] : [])).slice(0, MOST_NAMES),
  ].join("");
}

/** Nothing changes at the hub before what is needed to go on lies in this browser. */
async function locksOut(typed: string, its: InABrowser | null): Promise<{ next: Now }> {
  const ready = await lockOthersOut(typed, its, HERE);
  await keepHere({ mine: ready });
  const { its: now, maps } = await goOnThere(ready, HERE, today());
  await keepHere({ mine: now });
  return { next: await whatStandsHere(`${now.moving ? "The others get a new key now, as soon as they can be reached." : LOCKED}${ready.spare ? A_NEW_ONE : ""}${atSingleMaps(maps)}`) };
}

export function IsIt({ its, typed, goes }: { its: InABrowser; typed: string; goes: Goes }) {
  const comesIn = async () => {
    await keepHere({ mine: its });
    return { next: await whatStandsHere("Your maps stand here again.") };
  };
  return (
    <>
      <p>Your spare key is right. Have you lost a phone or a computer on which your maps stood?</p>
      <Does does="No, only show them here" ask={() => or(comesIn())} then={({ next }) => goes(next)} />
      <p>When you have, all of your maps get a new key, and the lost one gets in nowhere any more. Your other browsers go out with it, and each comes in again with your spare key.</p>
      <Does does="Yes, lock it out" isQuiet ask={() => or(locksOut(typed, null))} then={({ next }) => goes(next)} />
    </>
  );
}

/* ---------- a browser that knows nothing ---------- */

const NOTHING = "That is no invitation, no link from your computer, and no spare key. Of a link all of it is needed, also what stands behind the #.";

export function Out({ says, wants, goes }: { says: string | undefined; /** The address of the map that they wanted to open. */ wants: string | null; goes: Goes }) {
  const look = async (pasted: string): Promise<Now | No> => {
    const [open, link] = [toConnect(pasted), theInvitationIn(pasted)];
    if (open) return { is: "asked", open };
    if (link) return "cannot" in link ? link : { is: "invited", link, its: null };
    if (/[/#]/.test(pasted)) return { cannot: NOTHING };
    return or(letIn(pasted, HERE).then((its): Now => ({ is: "back", its, typed: pasted })));
  };
  return (
    <>
      <div role="status">{says && <p>{says}</p>}</div>
      {wants && (
        <p>
          When you have System Map Wiki on a computer, you open it with this: <Line says={`links ${wants.slice(0, SHORT)} --open`} />
        </p>
      )}
      <p>Your maps can stand here: those at which others have let you in, and those that you have sent. This browser doesn't know you yet.</p>
      <Typed label="An invitation, a link from your computer, or your spare key" does="Go on" ask={look} then={goes} />
      <ul>
        <li>
          <b>Somebody has invited you.</b> You can also open their link in this browser.
        </li>
        <li>
          <b>You have System Map Wiki on a computer.</b> Type this in a terminal there, and open "Your phone, and other browsers". It shows a link, and a code to scan: <Line says="me" />
        </li>
        <li>
          <b>Your maps stood in another browser, or this one has forgotten them.</b> Your spare key brings them here.
        </li>
      </ul>
    </>
  );
}

/* ---------- their maps ---------- */

const SOON = 15_000;
const MOST_AT_ONCE = 40; // the hub says no to more than fifty requests in ten seconds
const OPENS = ["as sent", "something else", "asks for login"];

/** This key is over. In another window of this browser they can have got the next one already, and then this one goes on with it. */
async function whatIsLeft({ nth, signer }: InABrowser, day: string): Promise<Now> {
  const kept = await keptHere();
  if (kept && "mine" in kept && (kept.mine.nth !== nth || kept.mine.signer !== signer)) return { is: "mine", its: kept.mine };
  await forgetHere();
  return { is: "out", says: `This browser was locked out on ${dayInWords(day)}, with your spare key. When you have System Map Wiki on a computer now, connect this browser from there. Otherwise your spare key brings your maps back.` };
}

export function Theirs({ its, says, goes }: { its: InABrowser; says: string | undefined; goes: Goes }) {
  const [all, setAll] = useState<readonly Found[] | null>(null);
  const [there, setThere] = useState<ReadonlyMap<string, Looked>>(new Map());
  const [waits, setWaits] = useState<readonly Moved[]>([]);
  const [trouble, setTrouble] = useState("");
  const looksOnce = useRef(async () => {});
  useEffect(() => {
    const seen = new Map<string, string>();
    let [from, isGone] = [0, false];
    const look = async () => {
      if (its.moving) {
        const { its: now, maps } = await goOnThere(its, HERE, today());
        if (!isGone) setWaits(stillIn(maps));
        if (!isGone && !now.moving) await keepHere({ mine: now }).then(() => goes({ is: "mine", its: now, says: `${LOCKED}${atSingleMaps(maps)}` }));
      }
      const mine = mineWith(its);
      const maps = await mine.all();
      if (isGone) return "over";
      setAll(maps);
      const some = maps.slice(from, from + MOST_AT_ONCE);
      from = from + MOST_AT_ONCE < maps.length ? from + MOST_AT_ONCE : 0;
      const stands = await mine.look(some);
      const isNew = [...stands].some(([address, at]) => seen.has(address) && seen.get(address) !== JSON.stringify(at));
      for (const [address, at] of stands) seen.set(address, JSON.stringify(at));
      setThere((before) => new Map([...before, ...stands]));
      setTrouble("");
      return isNew ? "new" : "same";
    };
    const orSaysWhy = async () => {
      try {
        return await look();
      } catch (e) {
        const day = await whenOver(its, HERE).catch(() => null);
        if (isGone) return "over";
        if (day) return whatIsLeft(its, day).then((now) => (goes(now), "over" as const));
        setTrouble(whyIn(e)); // what stood here stays
        return "same";
      }
    };
    looksOnce.current = async () => void (await orSaysWhy());
    const stops = whileInSight(orSaysWhy, { soon: SOON });
    return () => ((isGone = true), stops());
  }, [its]);

  const keeps = async (next: InABrowser, says: string): Promise<{ next: Now }> => (await keepHere({ mine: next }), { next: { is: "mine", its: next, says } });
  const forgets = async (): Promise<{ next: Now }> => (await forgetHere(), { next: { is: "out", says: "This browser has forgotten your key. Your spare key brings it back." } });
  const leaves = (address: string) => or(mineWith(its).leave(address).then(async () => (await looksOnce.current(), {})));
  const where = `${window.location.host}${window.location.pathname}`.replace(/\/$/, "");
  return (
    <>
      <div role="status">{says && <p>{says}</p>}</div>
      <p role="status">{trouble}</p>
      {waits.length > 0 && (
        <p className="waits">
          The browser that you have locked out still gets in at {namesOf(waits)}, because that couldn't be reached. This page tries it again by itself.
        </p>
      )}
      {all && (all.length ? <ul className="maps">{all.map((one) => <TheirMap key={one.address} its={one} there={there.get(one.address)} opens={async () => (await mineWith(its).linkToOpen(one.address)).link} leaves={() => leaves(one.address)} />)}</ul> : <p>There is no map yet.</p>)}
      {/* with another key all of it stands there as at the beginning, and nothing that they have seen or typed before */}
      {all && (
        <Fragment key={`${its.signer} ${its.nth} ${its.spare}`}>
          {all.length > 0 && its.spare !== undefined && (
            <TheSpareKey
              show={async () => ({ spare: its.spare!, more: <>You type it on this page, so write down where that is, too: <b>{where}</b></> })}
              written={(last) => or(isWrittenDown(its, last, HERE).then((next) => keeps(next, "Your spare key isn't in this browser any more. Keep it where you will find it in a year: nobody can show it to you again.")))}
              then={({ next }) => goes(next)}
            >
              Your key lies only in this browser, and a browser can forget it. With your spare key all of your maps come back, here or somewhere else, and you lock out a phone or a computer that you have lost. Write it on paper, or put it where you keep your passwords.
            </TheSpareKey>
          )}
          <Part title="Another invitation" isOpen={all.length === 0}>
            <Typed label="Open its link in this browser, or paste it here" does="Go on" ask={async (pasted) => pastedIn(theInvitationIn(pasted), its)} then={goes} />
          </Part>
          <Part title="I have lost a phone or a computer">
            <p>All of your maps get a new key, and the lost one gets in nowhere any more. What you have asked and answered stays, with your name.</p>
            <p>Your other browsers go out with it, because nobody can tell them apart from the lost one. Each comes in again with your spare key.</p>
            {its.spare === undefined ? (
              <WithTheKey does="Lock all others out" ask={(typed) => or(locksOut(typed, its))} then={({ next }) => goes(next)} />
            ) : (
              <>
                <p>That one can lie on the lost one, too. So you get a new one, and write it down afterwards.</p>
                <Does does="Lock all others out" ask={() => or(locksOut(its.spare!, its))} then={({ next }) => goes(next)} />
              </>
            )}
          </Part>
          <Part title="This browser">
            <p>Your own key lies here. With it you read your maps, ask and answer, and nothing else. Whoever has this browser in their hands can do the same.</p>
            <OnAnIPhone>An iPhone forgets this page when you haven't opened it for seven days. On your home screen it stays, but there you type your spare key once more.</OnAnIPhone>
            <p>
              When you have System Map Wiki on a computer, type this there, and let it in with your spare key. It takes the place of this browser, and you connect this one from there: <Line says="me" />
            </p>
            {its.spare === undefined ? <Does does="Take my key out of this browser" isQuiet ask={() => or(forgets())} then={({ next }) => goes(next)} /> : <p>To take your key out of this browser, write down your spare key first.</p>}
          </Part>
        </Fragment>
      )}
    </>
  );
}
const pastedIn = (link: Link | No | null, its: InABrowser): Now | No => (!link ? { cannot: "That is no invitation. All of its link is needed, also what stands behind the #." } : "cannot" in link ? link : { is: "invited", link, its: { mine: its } });

function TheirMap({ its: { name }, there, opens, leaves }: { its: Found; there: Looked | undefined; opens: () => Promise<string>; leaves: () => Promise<object | No> }) {
  if (!there || OPENS.includes(there.is)) return <OneMap name={name} asked={there?.asked} signIn={there?.signIn} opens={opens} />;
  return (
    <ClosedMap name={name}>
      <span>{there.is === "silent" ? "It stands at another hub, and a page like this one can't ask there." : "You don't get in there any more. Somebody has taken you off its list, or the map is gone."}</span>
      <Does does="Take it off this page" isQuiet ask={leaves} then={() => {}} />
    </ClosedMap>
  );
}
