// Where somebody chooses how they want to see the map. It stands beside it, so they see at once what a choice does.

import { type ReactNode, useEffect, useMemo, useState } from "react";
import { canMeet, circleIn, type Level, named, wayRound, whatItDoes } from "../core/index.ts";
import { useSaid } from "./address.ts";
import { useDrawn } from "./drawn.ts";
import { some, useHere } from "./here.ts";
import { LooksAsFile } from "./LooksAsFile.tsx";
import { aColourForEach, circleAt, circlesOn, COLOURS, focusOn, hidesSomeNames, inFocus, IS_OPEN, isCrowded, isPage, isPlain, type Looks, looksInWords, onThisMap, PLAIN, SEEN_AS, standsOut } from "./looks.ts";
import { Top } from "./Page.tsx";
import { keyboardTo } from "./sight.ts";
import { usePhone } from "./window.ts";

export const HOW_IT_LOOKS = "How it looks";

const SIGNS: Record<Looks["signs"], string> = { signs: "Plus and minus", lines: "Dotted lines", both: "Both" };

/** What somebody can choose on this map: whatever makes a difference somewhere on it. On a phone arrows never meet. */
function useChoices(): { junctions: boolean; signs: boolean; names: boolean; colours: boolean } {
  const { map } = useHere();
  const isPhone = usePhone();
  return useMemo(() => ({ junctions: !isPhone && canMeet(map), signs: map.arrows.some((a) => a.sign), names: hidesSomeNames(map), colours: map.groups.length > 0 }), [map, isPhone]);
}

/** Does anything behind the button help on this map? One thing can stand out on every large picture. And what somebody sees already, they can change. */
export function useCanChoose(): boolean {
  const { map, looks } = useHere();
  const can = Object.values(useChoices()).includes(true);
  return useMemo(() => can || isCrowded(map) || !isPlain(onThisMap(map, looks)), [can, map, looks]);
}

/** In a wiki of their own somebody hears how boxes get colours: where they choose how the map looks, and without a button for that, where they read how to read it. */
export function ColoursToo() {
  const { map, sent } = useHere();
  return map.groups.length > 0 || sent ? null : <p className="quiet">Boxes can have colours, too: tell {map.keptBy} which of them belong together as a group.</p>;
}

export function HowItLooks({ level }: { level: Level }) {
  const { map, looks, onLooks } = useHere();
  const can = useChoices();
  const change = (its: Partial<Looks>) => onLooks({ ...looks, ...its });
  const { junctions, boxes } = useDrawn(level);
  const meet = junctions.length;
  const hasColours = map.groups.some((g) => named(looks.colours, g.name)); // one can be kept for a group that isn't there any more
  const isTooLarge = useTooLarge(level, looks);
  const [isAtColours, setIsAtColours] = useState(false); // whoever takes the last colour away can still give another one
  const plain = () => {
    onLooks(PLAIN);
    setIsAtColours(false);
    keyboardTo(document.querySelector<HTMLElement>("#title")); // the button goes
  };
  return (
    <>
      <Top above="only for you" title={HOW_IT_LOOKS} />
      <p>{useSaid() && "The link that you have opened says how the map looks. You can change it here. "}Only what you see changes. The map stays the same.</p>

      {can.junctions && (
        <section>
          <Switch on={looks.junctions} onChange={(junctions) => change({ junctions })} says="Junctions">
            Where there is room, arrows that arrive at the same side of a box meet at a small square, and go on as one.
          </Switch>
          <p role="status" className="quiet">
            {looks.junctions && (meet ? `${some(meet, "junction")} on this picture.` : "On this picture no arrows meet.")}
          </p>
        </section>
      )}

      {can.signs && (
        <fieldset>
          <legend>How one thing changes another</legend>
          {SEEN_AS.map((signs) => (
            <label key={signs} className="seen-as">
              <input type="radio" name="signs" checked={looks.signs === signs} onChange={() => change({ signs })} />
              <Sample of={signs} />
              <span>{SIGNS[signs]}</span>
            </label>
          ))}
          {looks.signs !== "signs" && <p className="quiet">{looksInWords(map, looks, { meet: meet > 0 })[0]}</p>}
        </fieldset>
      )}
      {can.signs && (
        <Switch on={looks.words} onChange={(words) => change({ words })} says="Words at the arrows">
          What each of these arrows is called. Without that the picture is calmer, and an arrow says it when you point at it, or open it.
        </Switch>
      )}

      {can.names && (
        <section>
          <Switch on={looks.names} onChange={(names) => change({ names })} says="All names in the boxes">
            A box that holds others shows the name of each one, however many there are.
          </Switch>
          <p role="status" className="quiet">
            {looks.names && !boxes.some(({ holds }) => holds?.isOpened) && "On this picture every box does that anyway."}
          </p>
        </section>
      )}

      {can.colours && (
        <section>
          <Switch on={hasColours || isAtColours} onChange={(now) => (setIsAtColours(now), change({ colours: now ? aColourForEach(map) : {} }))} says="Colours">
            Each group of boxes has a colour of its own.
          </Switch>
          {(hasColours || isAtColours) &&
            map.groups.map(({ name, title }) => (
              <fieldset key={name} className="colours">
                <legend>{title}</legend>
                {[null, ...COLOURS].map((colour) => {
                  const isIt = (named(looks.colours, name) ?? null) === colour;
                  const { [name]: _, ...others } = looks.colours;
                  return (
                    <label key={colour} title={colour ?? "no colour"}>
                      <input type="radio" name={`group ${name}`} aria-label={colour ?? "no colour"} checked={isIt} onChange={() => (setIsAtColours(true), change({ colours: colour ? { ...others, [name]: colour } : others }))} />
                      <span style={colour ? { background: `var(--${colour})` } : undefined} />
                    </label>
                  );
                })}
              </fieldset>
            ))}
        </section>
      )}
      <ColoursToo />

      {isTooLarge && (
        <Switch on={looks.whole} onChange={(whole) => change({ whole })} says="The whole picture at once">
          It gets as small as it has to be for that.
        </Switch>
      )}
      <WhatStandsOut level={level} onChange={change} />

      {!isPlain(onThisMap(map, looks)) && (
        <p className="plain">
          <button type="button" className="or" onClick={plain}>
            Plain again
          </button>
        </p>
      )}
      <LooksAsFile />
    </>
  );
}

/** On a large picture one thing can stand out, and the rest gets pale. It is offered where that helps, and where arrows lead back to where they began. */
function WhatStandsOut({ level, onChange }: { level: Level; onChange: (its: Partial<Looks>) => void }) {
  const { map, looks, open } = useHere();
  const all = circlesOn(map);
  const here = useMemo(() => all.filter((its) => circleIn(level, its)), [all, level]);
  const groups = useMemo(() => map.groups.filter((its) => standsOut(map, level, { ...PLAIN, focus: focusOn(map, its) }, "")), [map, level]);
  const circle = circleAt(map, looks);
  const focus = circle ? undefined : inFocus(map, looks, open);
  const group = focus && !isPage(focus) ? focus : null;
  const isNamed = looks.focus !== IS_OPEN;
  const [said] = useState(isNamed ? focus : undefined); // by a link, mostly. It can be chosen again, as long as this stands here
  const always = said && isPage(said) ? said : null;
  const isNowhere = (circle || looks.focus) && !standsOut(map, level, looks, open);
  if (!isCrowded(map) && !all.length && !focus && !said) return null;
  return (
    <fieldset>
      <legend>What stands out</legend>
      <OneOf is={!circle && (isNamed && !focus)} onChoose={() => onChange({ focus: "", circle: "" })} says="Everything" />
      <OneOf is={!circle && !isNamed} onChoose={() => onChange({ focus: IS_OPEN, circle: "" })} says="What is open">
        A box or an arrow with what it deals with, or a story with its steps. The rest gets pale.
      </OneOf>
      {always && <OneOf is={focus === always} onChoose={() => onChange({ focus: always.name, circle: "" })} says={`"${always.title}"`} />}
      {map.groups.length > 0 && (
        <OneOf is={group !== null} onChoose={() => onChange({ focus: focusOn(map, groups[0]!), circle: "" })} isOff={!groups.length} says="A group">
          {groups.length ? "All boxes that belong together, with what they deal with." : "On this picture no box belongs to a group."}
        </OneOf>
      )}
      {group && groups.length > 0 && (
        <fieldset className="which" aria-label="Which group">
          {groups.map((its) => (
            <OneOf key={its.name} is={its === group} name="group" onChoose={() => onChange({ focus: focusOn(map, its) })} says={its.title} />
          ))}
        </fieldset>
      )}
      {all.length > 0 && (
        <OneOf is={circle !== null} onChoose={() => onChange({ circle: here[0]!.through[0]! })} isOff={!here.length} says="A circle">
          {here.length ? "Arrows that lead back to where they began, a feedback loop." : "On this picture no arrows lead back to where they began."}
        </OneOf>
      )}
      {circle && here.length > 0 && (
        <fieldset className="which" aria-label="Which circle">
          {here.map((its) => (
            <OneOf key={its.through[0]} is={its === circle} name="circle" onChoose={() => onChange({ circle: its.through[0]! })} says={wayRound(map, its)}>
              {its === circle && whatItDoes(its)}
            </OneOf>
          ))}
        </fieldset>
      )}
      <p role="status" className="quiet">
        {isNowhere && (circle || isNamed ? "It isn't in this picture, so nothing is pale here." : "Open a box, an arrow or a story, and the rest gets pale.")}
      </p>
    </fieldset>
  );
}

const OneOf = ({ is, name = "stands out", onChoose, isOff = false, says, children }: { is: boolean; name?: string; onChoose: () => void; isOff?: boolean; says: string; children?: ReactNode }) => (
  <label className="one-of">
    <input type="radio" name={name} checked={is} disabled={isOff} onChange={onChoose} />
    <span>
      {says}
      {children && <span className="says">{children}</span>}
    </span>
  </label>
);

/** Does somebody have to move the picture to see all of it? On a phone everybody does, and it is made for that. */
function useTooLarge(level: Level, looks: Looks): boolean {
  const isPhone = usePhone();
  const [is, setIs] = useState(false);
  useEffect(() => {
    const places = [...document.querySelectorAll(".left, .left .picture")];
    const watch = new ResizeObserver(() => setIs(places.some((its) => its.scrollWidth > its.clientWidth || its.scrollHeight > its.clientHeight)));
    for (const its of places) watch.observe(its);
    return () => watch.disconnect();
  }, [level, looks]);
  return !isPhone && (looks.whole || is);
}

/** What is on or off, and under it what it does. */
const Switch = ({ on, onChange, says, children }: { on: boolean; onChange: (now: boolean) => void; says: string; children: ReactNode }) => (
  <label className="switch">
    <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
    <span>
      <b>{says}</b>
      <span className="says">{children}</span>
    </span>
  </label>
);

/** A plus and a minus, as the picture shows them then. */
const Sample = ({ of }: { of: Looks["signs"] }) => (
  <svg className="sample" viewBox="0 0 92 24" aria-hidden>
    {[0, 50].map((x, isMinus) => (
      <g key={x} className={isMinus && of !== "signs" ? "dotted" : undefined}>
        <path className="wire" d={`M${x + 1} 8H${x + 34}`} />
        <path className="head" d={`M${x + 41} 8l-8 -4.2v8.4z`} />
        {of !== "lines" && (
          <text x={x + 27} y={22.5}>
            {isMinus ? "−" : "+"}
          </text>
        )}
      </g>
    ))}
  </svg>
);
