// The first page.

import { dayInWords, inShort, opensAt, partNamed, sentence } from "../core/index.ts";
import { HOW_TO_READ, Labs, WhatItIs } from "./About.tsx";
import { hrefOf } from "./address.ts";
import { some, useHere } from "./here.ts";
import { Top, WordsHere } from "./Page.tsx";
import type { Mine } from "./remembered.ts";
import { Said } from "./Said.tsx";

/** What the system is about, in the team's own words. When they tell it step by step, the picture has the same numbers. "gone" are questions that somebody asked here, and that stand there no more. */
export function Start({ gone }: { gone: readonly Mine[] }) {
  const { map, questions, sent, toTry, ways } = useHere();
  const whole = partNamed(map, opensAt(map)); // the part that stands open at first
  const answered = questions.filter((q) => q.answers.length);
  return (
    <>
      <Top above="start here" title={whole?.title ?? map.name} />
      {gone.map((q) => (
        <p key={q.id} className="note">
          Your question isn't there any more. If it was answered, the map should say it now: <a href={hrefOf(`/questions/${q.id}`)}>{inShort(q.words)}</a>
        </p>
      ))}
      {whole && <div className="steps">{whole.before.length ? <Said of={whole.before} /> : <p>{sentence(whole.responsibleFor)}</p>}</div>}
      {whole && <WordsHere on={whole} />}
      <h3>Now try it</h3>
      <p>Click an arrow, and read what you can count on there. {ways && "At the foot of its page you can ask. "}A question mark shows where somebody has asked something.</p>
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
      {sent && (
        <>
          <p>
            {toTry
              ? `This map is here to try, as it was on ${dayInWords(sent)}. You can ask, answer and delete. Nobody else sees that, and it is gone when you load this page again.`
              : `Somebody has sent this map, as it was on ${dayInWords(sent)}. You can look at all of it, and nobody can change it here.`}
          </p>
          <p>
            It was made with System Map Wiki, which is free and open source, and built by <Labs />. <WhatItIs />
          </p>
        </>
      )}
    </>
  );
}
