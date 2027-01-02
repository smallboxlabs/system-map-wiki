// The first page.

import { dayInWords, inShort, kindsOn, opensAt, partNamed, sentence, underItsName } from "../core/index.ts";
import { HOW_TO_READ, Labs, WhatItIs } from "./About.tsx";
import { hrefOf } from "./address.ts";
import { whyShut } from "./at-this-link.ts";
import { canAsk, type Here, some, useHere } from "./here.ts";
import { Top, WordsHere } from "./Page.tsx";
import type { Mine } from "./remembered.ts";
import { NewHere, NONE, Said } from "./Said.tsx";
import { IS_SENT } from "./sent.ts";
import { ChangeIt } from "./TakeItAlong.tsx";
import { WhatIsDifferent } from "./WhatIsDifferent.tsx";

/** What a map is that somebody has sent, and what whoever has opened it can do there. */
function whatItIs({ sent, toTry, link, file, you }: Here): string {
  const day = dayInWords(sent);
  if (file) return `This map came in a file, as it was on ${day}. It is open only here. Nothing of it was sent, and nobody else sees what you write.`;
  if (toTry) return `This map is here to try, as it was on ${day}. You can ask, answer and delete. Nobody else sees that, and it is gone when you load this page again.`;
  if (link?.isTheirs) return `This is your map, as you sent it on ${day}. ${link.is === "shut" ? whyShut(link) : "Whoever has a link to ask can ask and answer here, and you can also delete."}`;
  if (link?.isOnTheList) return `You have opened this map from your own list. This is how it was on ${day}. ${link.is === "shut" ? whyShut(link) : `You ask and answer here as ${you}, and nobody else can use that name.`}`;
  const what = `Somebody has sent this map, as it was on ${day}.`;
  if (link?.is === "shut") return `${what} You can look at all of it. ${whyShut(link)}`;
  if (link) return `${what} You can ask and answer in it, and everybody who can ask here can read that. Nobody can change the map here.`;
  return `${what} You can look at all of it, and nobody can change it here.${IS_SENT ? " To ask something, you need a link to ask from whoever has sent it." : ""}`;
}

/** What the system is about, in the team's own words. When they tell it step by step, the picture has the same numbers. "gone" are questions that somebody asked here, and that stand there no more. */
export function Start({ gone }: { gone: readonly Mine[] }) {
  const here = useHere();
  const { map, questions, sent, file, since } = here;
  const whole = partNamed(map, opensAt(map)); // the part that stands open at first
  const answered = questions.filter((q) => q.answers.length);
  const { asks, changes } = kindsOn(map);
  const atAnArrow = [asks && "what you can count on there", changes && "why the one changes the other"].filter(Boolean).join(", or ");
  return (
    <>
      <Top above="start here" title={whole?.title ?? map.name} />
      <WhatIsDifferent />
      {gone.map((q) => (
        <p key={q.id} className="note">
          Your question isn't there any more. If it was answered, the map should say it now: <a href={hrefOf(`/questions/${q.id}`)}>{inShort(q.words)}</a>
        </p>
      ))}
      {whole && (
        <NewHere value={since.on(whole)?.its ?? NONE}>
          <div className="steps">{whole.before.length ? <Said of={whole.before} /> : <p>{sentence(underItsName(whole))}</p>}</div>
        </NewHere>
      )}
      {whole && <WordsHere on={whole} />}
      <h3>Now try it</h3>
      <p>Click an arrow, and read {atAnArrow}. {canAsk(here) && "At the foot of its page you can ask. "}A question mark shows where somebody has asked something.</p>
      {answered.length === 1 && (
        <p>
          1 question has an answer: <a href={hrefOf(`/questions/${answered[0]!.id}`)}>{inShort(answered[0]!.words)}</a>
        </p>
      )}
      {answered.length > 1 && (
        <p>
          <a href={hrefOf("/questions")}>{some(answered.length, "question")}</a> have an answer.
        </p>
      )}
      <p>
        <a href={hrefOf("/about")}>{HOW_TO_READ}</a>
      </p>
      {file && <ChangeIt />}
      {sent && (
        <>
          <p>{whatItIs(here)}</p>
          <p>
            It was made with System Map Wiki, which is free and open source, and built by <Labs />. <WhatItIs />
          </p>
        </>
      )}
    </>
  );
}
