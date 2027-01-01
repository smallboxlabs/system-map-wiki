// Where somebody chooses how they want to see the map. It stands beside it, so they see at once what a choice does.

import type { ReactNode } from "react";
import { type Level, named } from "../core/index.ts";
import { useDrawn } from "./drawn.ts";
import { some, useHere } from "./here.ts";
import { aColourForEach, COLOURS, type Looks, looksInWords, PLAIN, SEEN_AS } from "./looks.ts";
import { Top } from "./Page.tsx";
import { usePhone } from "./window.ts";

export const HOW_IT_LOOKS = "How it looks";

const SIGNS: Record<Looks["signs"], string> = { signs: "Plus and minus", lines: "Dotted lines", both: "Both" };

/** Is there anything to choose? On a phone arrows never meet, and not every map has signs and groups. */
export function useCanChoose(): boolean {
  const { map } = useHere();
  return !usePhone() || map.groups.length > 0 || map.arrows.some((a) => a.sign);
}

export function HowItLooks({ level }: { level: Level }) {
  const { map, looks, onLooks, sent } = useHere();
  const isPhone = usePhone();
  const change = (its: Partial<Looks>) => onLooks({ ...looks, ...its });
  const meet = useDrawn(level).junctions.length;
  const hasSigns = map.arrows.some((a) => a.sign);
  const hasColours = Object.keys(looks.colours).length > 0;
  const isPlain = looks === PLAIN || (!looks.junctions && !hasColours && looks.signs === PLAIN.signs);
  return (
    <>
      <Top above="only for you" title={HOW_IT_LOOKS} />
      <p>Only what you see changes. The map stays the same.</p>

      {!isPhone && (
        <section>
          <Switch on={looks.junctions} onChange={(junctions) => change({ junctions })} says="Junctions">
            Arrows that arrive at the same side of a box meet at a small square, and go on as one.
          </Switch>
          <p role="status" className="quiet">
            {looks.junctions && (meet ? `${some(meet, "junction")} on this picture.` : "On this picture no arrows meet.")}
          </p>
        </section>
      )}

      {hasSigns && (
        <fieldset>
          <legend>How one thing changes another</legend>
          {SEEN_AS.map((signs) => (
            <label key={signs} className="seen-as">
              <input type="radio" name="signs" checked={looks.signs === signs} onChange={() => change({ signs })} />
              <Sample of={signs} />
              <span>{SIGNS[signs]}</span>
            </label>
          ))}
          {looks.signs !== "signs" && <p className="quiet">{looksInWords(map, { ...PLAIN, signs: looks.signs })}</p>}
        </fieldset>
      )}

      {map.groups.length > 0 && (
        <section>
          <Switch on={hasColours} onChange={(now) => change({ colours: now ? aColourForEach(map) : {} })} says="Colours">
            Each group of boxes has a colour of its own.
          </Switch>
          {hasColours &&
            map.groups.map(({ name, title }) => (
              <fieldset key={name} className="colours">
                <legend>{title}</legend>
                {[null, ...COLOURS].map((colour) => {
                  const isIt = (named(looks.colours, name) ?? null) === colour;
                  const { [name]: _, ...others } = looks.colours;
                  return (
                    <label key={colour} title={colour ?? "no colour"}>
                      <input type="radio" name={`group ${name}`} aria-label={colour ?? "no colour"} checked={isIt} onChange={() => change({ colours: colour ? { ...others, [name]: colour } : others })} />
                      <span style={colour ? { background: `var(--${colour})` } : undefined} />
                    </label>
                  );
                })}
              </fieldset>
            ))}
        </section>
      )}
      {!map.groups.length && !sent && <p className="quiet">Boxes can have colours, too: tell {map.keptBy} which of them belong together as a group.</p>}

      {!isPlain && (
        <p className="plain">
          <button type="button" className="or" onClick={() => onLooks(PLAIN)}>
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
