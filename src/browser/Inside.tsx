// What is inside a box when somebody else keeps a map of it: the way there, or whom to ask. And in that map the way back. Nothing is asked before somebody clicks.

import { useEffect, useRef, useState } from "react";
import type { Part } from "../core/index.ts";
import { amongYourMaps, linkInside, linkTo, NOTHING_HERE, openLink, whereItStands } from "../links/index.ts";
import { useAsking } from "./asking.tsx";
import { Cannot } from "./Fields.tsx";
import { useHere } from "./here.ts";
import { keepWayBack, wayBackTo } from "./remembered.ts";
import { ADDRESS, IS_SENT } from "./sent.ts";

const HAS_ENDED = "It doesn't open from here any more. Whoever keeps that map has ended the link in this box, or has taken the map back. Ask them, or whoever has sent you this one.";

export function Inside({ part, its: { at, version } }: { part: Part; its: NonNullable<Part["itsMap"]> }) {
  const { map, inside, enters, onEntered } = useHere();
  const place = useRef<HTMLDivElement>(null);
  const { hub, address } = whereItStands(at);
  const isHere = IS_SENT && hub === window.location.origin;
  const link = isHere ? linkInside(inside, { box: part.page, at }, hub) : null;
  const leads = (to: string) => {
    keepWayBack(address, { name: map.name, to: window.location.href });
    window.location.assign(to);
  };
  /** It is asked for first. So when it doesn't open, nobody has left what they were reading. */
  const opens = async () => {
    const its = await openLink(link!);
    return "cannot" in its ? { cannot: its.cannot === NOTHING_HERE ? HAS_ENDED : its.cannot } : {};
  };
  const { isBusy, cannot, go } = useAsking(opens, () => leads(linkTo(link!)));
  useEffect(() => {
    if (enters !== part.page) return;
    onEntered();
    if (link) void go();
  }, [enters]);
  useEffect(() => {
    if (cannot) place.current!.scrollIntoView({ block: "nearest" });
  }, [cannot]);
  return (
    <section ref={place} className="inside">
      <h3>Inside it</h3>
      <p>
        A map of its own, which somebody else keeps.{version !== null && ` This box was drawn from version ${version} of it.`}
      </p>
      {link && (
        <button type="button" className="or" aria-disabled={isBusy} onClick={() => void go()}>
          {isBusy ? "One moment" : "Look inside"}
        </button>
      )}
      <Cannot says={cannot} />
      {isHere && !link && (
        <>
          <p>There is no link to it in this box. Whoever has a place at that map opens it from their own maps.</p>
          <button type="button" className="or" onClick={() => leads(amongYourMaps(at))}>
            Open it from my maps
          </button>
        </>
      )}
      {IS_SENT && !isHere && <p>It stands at {new URL(at).host}, and from here nobody gets there. Ask whoever keeps it for a link.</p>}
    </section>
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
