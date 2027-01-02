// What is inside a box when somebody else keeps a map of it: the way there, or whom to ask. And in that map the way back. Nothing is asked before somebody clicks.

import { useEffect, useRef, useState } from "react";
import { factAs, type Part } from "../core/index.ts";
import { amongYourMaps, type Link, linkInside, linkTo, NOTHING_HERE, openLink, whereItStands } from "../links/index.ts";
import { type No, useAsking } from "./asking.tsx";
import { Cannot } from "./Fields.tsx";
import { OPENS_A_FILE } from "./from-a-file.ts";
import { useHere } from "./here.ts";
import { keepWayBack, wayBackTo } from "./remembered.ts";
import { Words } from "./Said.tsx";
import { ADDRESS, IS_AMONG_THEIRS, IS_SENT } from "./sent.ts";
import { whatIsInside } from "./server.ts";

const HAS_ENDED = "It doesn't open from here any more. Whoever keeps that map has ended the link in this box, or has taken the map back. Ask them, or whoever has sent you this one.";

export function Inside({ part: { page }, its: { at, version } }: { part: Part; its: NonNullable<Part["itsMap"]> }) {
  const { enters, onEntered } = useHere();
  useEffect(() => {
    if (enters === page) onEntered(); // by now the button below has heard it, when there is one
  }, [enters]);
  return (
    <section className="inside">
      <Words as="h3" of={[factAs("map", at)]}>
        Inside it
      </Words>
      <p>
        A map of its own, which somebody else keeps.{version !== null && ` This box was drawn from version ${version} of it.`}
      </p>
      {IS_SENT || OPENS_A_FILE ? <FromALink page={page} at={at} /> : <FromTheWiki page={page} />}
    </section>
  );
}

/** The way in. Whoever has clicked on the door of this box in the picture has asked for it already. */
function Door<Its extends object>({ page, ask, then }: { page: string; ask: () => Promise<Its | No>; then: (its: Its) => void }) {
  const { enters } = useHere();
  const place = useRef<HTMLDivElement>(null);
  const { isBusy, cannot, go } = useAsking(ask, then);
  useEffect(() => {
    if (enters === page) void go();
  }, [enters]);
  useEffect(() => {
    if (cannot) place.current!.scrollIntoView({ block: "nearest" });
  }, [cannot]);
  return (
    <div ref={place}>
      <button type="button" className="or" aria-disabled={isBusy} onClick={() => void go()}>
        {isBusy ? "One moment" : "Look inside"}
      </button>
      <Cannot says={cannot} />
    </div>
  );
}

/**
 * On the hub both maps have the same page, so the other one opens in the place of this one, and a way back stands above it. Whoever has come from their own maps
 * goes there over those, because only that page knows whether they have a place at the other one, too.
 */
function FromALink({ page, at }: { page: string; at: string }) {
  const { map, inside } = useHere();
  const [hasEnded, setHasEnded] = useState(false);
  const { hub, address } = whereItStands(at);
  if (hub !== window.location.origin) return <p>It stands at {new URL(at).host}, and from here nobody gets there. Ask whoever keeps it for a link.</p>;
  const link = linkInside(inside, { box: page, at }, hub);
  const leads = (to: string) => {
    keepWayBack(address, { name: map.name, to: window.location.href });
    window.location.assign(to);
  };
  /** It is asked for first. So when it doesn't open, nobody has left what they were reading. */
  const asks = async (link: Link) => {
    const its = await openLink(link);
    const isOver = "cannot" in its && its.cannot === NOTHING_HERE;
    setHasEnded(isOver);
    return "cannot" in its && !its.signIn ? { cannot: isOver ? HAS_ENDED : its.cannot } : {}; // when it asks for a login, they sign in over there
  };
  return (
    <>
      {link && <Door page={page} ask={() => asks(link)} then={() => leads(IS_AMONG_THEIRS ? amongYourMaps(at, link) : linkTo(link))} />}
      {(!link || hasEnded) && (
        <>
          <p>{!link && "There is no link to it in this box. "}Whoever has a place at that map opens it from their own maps.</p>
          <button type="button" className="or" onClick={() => leads(amongYourMaps(at))}>
            Open it from my maps
          </button>
        </>
      )}
    </>
  );
}

/** In the wiki the server knows the way. The other map stands somewhere else, where no page could know the way back. So it opens beside this one. */
function FromTheWiki({ page }: { page: string }) {
  const [held, setHeld] = useState<string | null>(null); // its address, when the browser has held the new tab back
  return (
    <>
      <Door page={page} ask={() => whatIsInside(page)} then={({ to }) => setHeld(window.open(to) ? "" : to)} />
      <p role="status">{held === "" && "It is open in a tab of its own."}</p>
      {held && (
        <p>
          Your browser has held the new tab back.{" "}
          <a href={held} target="_blank" rel="noreferrer" onClick={() => setHeld("")}>
            Open it here
          </a>
        </p>
      )}
    </>
  );
}

/** For whoever has come through a box of another map. It is a button, and no link: whoever gave that away would give away the other map. */
export function WayBack() {
  const [back] = useState(() => wayBackTo(ADDRESS));
  if (!back) return null;
  return (
    <p className="back">
      <button type="button" onClick={() => window.location.assign(back.to)}>
        <span aria-hidden>←</span> Back to {back.name}
      </button>
    </p>
  );
}
