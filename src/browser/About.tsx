// What stands beside the map and is no part of it: how to read it and how it stays up to date, and the instructions for everybody who changes it.

import { dayInWords, howToReadIt, kindsOn, opensAt, type Page, underTheNames } from "../core/index.ts";
import { hrefOf } from "./address.ts";
import { whyShut } from "./at-this-link.ts";
import { isLarge } from "./Find.tsx";
import { type Here, useHere } from "./here.ts";
import { ColoursToo, useCanChoose } from "./HowItLooks.tsx";
import { COLOURS, type Different, whatIsDifferent } from "./looks.ts";
import { Sections, Top } from "./Page.tsx";
import { Said } from "./Said.tsx";
import { IS_SENT } from "./sent.ts";
import { usePhone } from "./window.ts";

export const HOW_TO_READ = "How to read this map";

/** The way to the page of the app, for whoever has only seen a map that somebody has sent. */
export const WhatItIs = ({ children = "What System Map Wiki is, and how to get it" }: { children?: string }) => (
  <a href="https://smallboxlabs.me/system-map-wiki" target="_blank" rel="noreferrer">
    {children}
  </a>
);

export const Labs = () => (
  <a href="https://smallboxlabs.me" target="_blank" rel="noreferrer">
    Smallbox Labs
  </a>
);

/** Where a map comes from that somebody has sent, and what whoever has opened it can do with it. */
function whereItComesFrom({ sent, number, toTry, link, file, you }: Here): string {
  const [day, version] = [dayInWords(sent), number === null ? "" : `version ${number} of `];
  if (file) return `This map came in a file. This is ${version ? `version ${number}, ` : ""}how it was on ${day}. It is open only here: nothing of it was sent, and the file stays as it is. You can look at all of it, ask and answer on it, and make a PDF. Nobody else sees what you write. It goes along when you copy the map for your AI, or save it as a file.`;
  if (link?.isTheirs) {
    const its = `This is ${version}your map, as you sent it on ${day}. When you send a new version, the same links show it.`;
    return `${its} ${link.is === "shut" ? whyShut(link) : "Everybody who has a link to ask can ask and answer here, under any name, and nobody checks it. When the map has the answer, delete the question, and there is room for the next one."}`;
  }
  if (link?.isOnTheList) return `You stand on the list of this map${you && `, as ${you}`}. This is ${version ? `version ${number}, ` : ""}how it was on ${day}. ${link.is === "shut" ? whyShut(link) : "Everybody who has a link to ask can ask and answer here, under any name, and nobody checks it. Only you can do that under yours."}`;
  const its = `Somebody has sent this map. This is ${version ? `version ${number}, ` : ""}how it was on ${day}. When they send a new version, the same link shows it. You can look at all of it, take a picture to your AI`;
  if (toTry) return `${its}, make a PDF, and try to ask and answer. Nobody else sees what you write here. In a wiki of your own, everybody who can open it does.`;
  if (link?.is === "shut") return `${its}, and make a PDF. ${whyShut(link)}`;
  if (link) return `${its}, make a PDF, ask and answer. Others with such a link can do the same, under any name, and nobody checks it. As long as nobody has answered, you can take a question of your own back, in this browser. When the map has the answer, whoever has sent it deletes the question.`;
  return `${its}, and make a PDF. Nobody can change anything here.${IS_SENT ? " To ask something, you need a link to ask from whoever has sent it." : ""}`;
}

export function About() {
  const here = useHere();
  const { map, questions, shared, you, sent, link, looks, since } = here;
  const different = whatIsDifferent(map, looks, { meet: !usePhone() });
  const whose = you ? "the name from your team's login." : `any name.${shared ? " The names can come from your team's login instead." : ""}`;
  const { asks, changes } = kindsOn(map);
  const hasDoors = map.parts.some((p) => p.inside && p.inside !== opensAt(map));
  const hasTheButton = useCanChoose();
  return (
    <>
      <Top above="about this map" title={HOW_TO_READ} />
      <p>Click something on the map, and its page opens here. The names above the map say which picture you are in. Click one, and you are there.{isLarge(map) && " In the list you can look for a word."}</p>
      <ul className="signs">
        <li>
          <span className="sign box" /> <strong>A box</strong> is a part of the system, and {underTheNames(map)}.{hasDoors && ' "Look inside" shows the parts in it.'}
          {map.parts.some((p) => p.itsMap) && " Some boxes have a map of their own, which somebody else keeps."}
        </li>
        <li>
          <span className="sign">→</span> <strong>An arrow</strong>{" "}
          {!asks
            ? "begins at what changes something, and points at what is changed. Its page says why."
            : `begins at whoever asks or does something${changes ? ", or at what changes something else" : ""}. Its page says what both sides can count on${changes ? ", or why the one changes the other" : ""}.`}
        </li>
        {map.arrows.some((a) => a.aside) && (
          <li>
            <span className="sign aside">→</span> <strong>A grey arrow</strong> is beside the main way.
          </li>
        )}
        {howToReadIt(map).map(({ is, what, says }) => (
          <li key={is}>
            {is === "sign" && <span className="sign small">+ −</span>}
            {is === "delay" && <span className="sign small">||</span>} <strong>{what}</strong> {says}
          </li>
        ))}
        <li>
          <span className="sign mark">?</span> <strong>A question mark</strong> shows where somebody has asked something. A filled one is new.
        </li>
        <li>
          <span className="sign number">1</span> <strong>A number</strong> shows the order: 1 comes first.
        </li>
        {since.isAny && (
          <li>
            <span className="sign beside" /> <strong>A line beside some words</strong> says that they are new {since.day}, when you were here last.
          </li>
        )}
        {questions.some((q) => [q, ...q.answers].some(({ by }) => by)) && (
          <li>
            <strong>Invited</strong>, behind a name, says that it stands on the list of this map, and nobody else can use it here. Every other name was typed, and nobody has checked it.
          </li>
        )}
      </ul>
      {different.length > 0 && (
        <>
          <h3>How you have chosen to see it</h3>
          <ul className="signs">
            {different.map(({ shownBy, says }) => (
              <li key={says}>
                <Shown by={shownBy} /> {says}
              </li>
            ))}
          </ul>
          <p>
            <a href={hrefOf("/looks")}>Change how it looks</a>
          </p>
        </>
      )}
      {!hasTheButton && <ColoursToo />}
      <h3>{sent ? "Where it comes from" : "How it stays up to date"}</h3>
      <p>
        {sent
          ? whereItComesFrom(here)
          : `Whoever can open this wiki can ask, answer and delete, under ${whose} Your team decides what the map says. When the map has the answer, the question is deleted. ${map.keptBy} can help you with the map.`}
        {map.instructions && (
          <>
            {" "}
            <a href={hrefOf("/instructions")}>Read the instructions</a>
          </>
        )}
      </p>
      {IS_SENT && (
        <p>
          The map was locked before it was sent here{link && ", and so is everything that people write here"}. Only a link to it opens it. <a href="/about">What we keep, and how to report a map</a>
        </p>
      )}
      <h3>About System Map Wiki</h3>
      <p>
        Free and open source. Use it, change it, and build on it. Made by <Labs />.{sent && <> <WhatItIs /></>}
      </p>
    </>
  );
}

/** What somebody finds in the picture, small, before the sentence about it. */
function Shown({ by }: { by: Different["shownBy"] }) {
  const colour = COLOURS.find((c) => c === by);
  if (colour) return <span className="sign box" style={{ background: `var(--${colour})` }} />;
  if (by === "a square") return <span className="sign square" />;
  if (by === "something pale") return <span className="sign box pale" />;
  return by === "a dotted line" ? <span className="sign dotted" /> : null;
}

/** The same file that whoever keeps the map reads: there is no second one. */
export function Instructions({ of }: { of: Page }) {
  const { map } = useHere();
  return (
    <>
      <Top above={<a href={hrefOf("/about")}>about this map</a>} title={of.title} />
      <p className="quiet file">
        For people and {map.keptBy} alike. This page is the file <code>system-map/{of.page}.md</code>.
      </p>
      <Said of={of.before} />
      <Sections of={of.sections} />
    </>
  );
}
