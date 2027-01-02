// Where somebody chooses how they want to see the map. It stands beside it, so they see at once what a choice does.

import { type ReactNode, useMemo, useState } from "react";
import { canMeet, type Level, named } from "../core/index.ts";
import { useSaid } from "./address.ts";
import { useDrawn } from "./drawn.ts";
import { some, useHere } from "./here.ts";
import { aColourForEach, COLOURS, hidesSomeNames, isPlain, type Looks, looksInWords, onThisMap, PLAIN, SEEN_AS } from "./looks.ts";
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

export const useCanChoose = (): boolean => Object.values(useChoices()).includes(true);

export function HowItLooks({ level }: { level: Level }) {
  const { map, looks, onLooks, sent } = useHere();
  const can = useChoices();
  const change = (its: Partial<Looks>) => onLooks({ ...looks, ...its });
  const { junctions, boxes } = useDrawn(level);
  const meet = junctions.length;
  const hasColours = map.groups.some((g) => named(looks.colours, g.name)); // one can be kept for a group that isn't there any more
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
      {!can.colours && !sent && <p className="quiet">Boxes can have colours, too: tell {map.keptBy} which of them belong together as a group.</p>}

      {!isPlain(onThisMap(map, looks)) && (
        <p className="plain">
          <button type="button" className="or" onClick={plain}>
            Plain again
          </button>
        </p>
      )}
    </>
  );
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
