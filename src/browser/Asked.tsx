// The questions at one place: what somebody asked, what people have said to it, a field to answer in, and a way to take the question away.

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { type Answer, dayInWords, inShort, named, type Question, whoKnows } from "../core/index.ts";
import { Cannot, Field, type Typed } from "./Fields.tsx";
import { canAsk, some, useHere } from "./here.ts";
import type { Ways } from "./server.ts";
import { keyboardTo } from "./sight.ts";

/** What somebody can do with a question that stands here. */
export type Doing = {
  typed: Typed;
  /** Has somebody opened it, or folded it? */
  unfolded: Readonly<Record<string, boolean>>;
  onUnfold: (question: string, now: boolean) => void;
  onAnswered: (question: Question) => Promise<void>;
  onDeleted: (question: Question) => Promise<void>;
};

/** One line for each, until somebody opens it. One that stood here alone is open already, and stays so when a second one comes. */
export function Asked({ of, doing }: { of: readonly Question[]; doing: Doing }) {
  const { question } = useHere();
  const [alone] = useState(of.length === 1 ? of[0]!.id : "");
  if (!of.length) return null;
  return (
    <section className="asked">
      <h3>{of.length === 1 ? "A question here" : `${of.length} questions here`}</h3>
      {of.map((q) => (
        <One key={q.id} q={q} isOpen={named(doing.unfolded, q.id) ?? [alone, question].includes(q.id)} doing={doing} />
      ))}
    </section>
  );
}

const CAME_ALONG = "This question came along with the map, so it stays here until you send the map again without it.";

const inARow = (names: string[]) => [names.slice(0, -1).join(", "), names.at(-1)].filter(Boolean).join(" or ");

function One({ q, isOpen, doing }: { q: Question; isOpen: boolean; doing: Doing }) {
  const here = useHere();
  const { map, questions, ways, link } = here;
  const first = inShort(q.words);
  const more = q.words.startsWith(first) ? q.words.slice(first.length).trim() : q.words; // what stands above already isn't said twice, when the words begin with it
  const isThere = questions.some((x) => x.id === q.id);
  return (
    <div id={q.id} className="one" role="group" aria-label={first} tabIndex={-1}>
      <h4>
        <button type="button" aria-expanded={isOpen} onClick={() => doing.onUnfold(q.id, !isOpen)}>
          <Mark q={q} />
          <span>
            {first} <span className="quiet">{q.answers.length ? some(q.answers.length, "answer") : "no answer yet"}</span>
          </span>
        </button>
      </h4>
      {isOpen && (
        <>
          <Said by={{ ...q, words: more }} />
          {q.answers.map((a, i) => (
            <Said key={i} id={answerAt(q.id, i + 1)} by={a} />
          ))}
          {!isThere ? (
            <TooLate isShut={link?.is === "shut"} words={doing.typed.words(q.id)} onTaken={() => doing.typed.onWords(q.id, "")} />
          ) : (
            <>
              {!q.answers.length && <p className="quiet">{`Who would know: ${inARow(whoKnows(map, q.at))}.`}</p>}
              {ways && (canAsk(here) || doing.typed.words(q.id)) && <Reply q={q} ways={ways} doing={doing} />}
              {ways && (!link || link.isTheirs) && (link?.along.has(q.id) ? <p className="quiet">{CAME_ALONG}</p> : <Delete q={q} ways={ways} doing={doing} />)}
            </>
          )}
        </>
      )}
    </div>
  );
}

/** The place of an answer on the page. */
export const answerAt = (question: string, nth: number) => `${question}.${nth}`;

/** Who said it, on which day, and the words as they were typed. */
const Said = ({ id, by: { who, day, words } }: { id?: string; by: Answer }) => (
  <div id={id} className={id ? "said answer" : "said"} tabIndex={-1}>
    <p className="by">
      <b>{who}</b>, <time dateTime={day}>{dayInWords(day)}</time>
    </p>
    {words && <p className="words">{words}</p>}
  </div>
);

const Reply = ({ q, ways, doing }: { q: Question; ways: Ways; doing: Doing }) => (
  <Field
    className="reply"
    field={q.id}
    label={q.answers.length ? "An answer, or a question back" : "An answer"}
    placeholder="In one or two sentences."
    by="Answered by"
    does="Answer"
    typed={doing.typed}
    send={(said) => ways.answer(q.id, said)}
    onSaved={doing.onAnswered}
  />
);

/** Somebody has deleted the question while an answer was being typed, or thrown away the link to ask, and all questions with it. The words stay until they are taken away. */
const TooLate = ({ isShut, words, onTaken }: { isShut: boolean; words: string; onTaken: () => void }) => (
  <div className="late" role="alert">
    <p>{isShut ? "The link to ask was thrown away" : "Somebody has deleted this question"} in the meantime, so your answer can't be saved here. These are your words:</p>
    <blockquote className="words">{words}</blockquote>
    <button type="button" className="or" onClick={onTaken}>
      Throw them away
    </button>
  </div>
);

/** It takes a second click, and that one says what goes with it. When somebody adds something in between, it begins again. */
function Delete({ q, ways, doing }: { q: Question; ways: Ways; doing: Doing }) {
  const answers = q.answers.length;
  const [read, setRead] = useState<number | null>(null); // how many answers stood there at the first click
  const [cannot, setCannot] = useState("");
  const [all, button, sentence] = [useRef<HTMLDivElement>(null), useRef<HTMLButtonElement>(null), useRef<HTMLParagraphElement>(null)];
  const isAsking = read === answers;
  useEffect(() => {
    if (!isAsking) return;
    keyboardTo(sentence.current); // on the sentence and not on the button, so nobody deletes by pressing twice
    all.current?.scrollIntoView({ block: "nearest" });
  }, [isAsking]);

  const keep = () => {
    flushSync(() => setRead(null));
    keyboardTo(button.current);
  };
  const remove = async () => {
    const sent = await ways.remove(q);
    if (!("cannot" in sent)) return doing.onDeleted(q);
    setCannot(sent.cannot);
    setRead(null);
  };

  return (
    <div
      ref={all}
      className="delete"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !isAsking) return;
        e.preventDefault();
        keep();
      }}
    >
      {isAsking ? (
        <>
          <p ref={sentence} tabIndex={-1}>
            {q.who} asked this{answers ? `, and ${answers === 1 ? "its answer goes" : `its ${answers} answers go`} with it. What isn't on the map yet is lost.` : ". Nobody has answered yet."}
          </p>
          <p className="two">
            <button type="button" className="do" onClick={() => void remove()}>
              Delete it
            </button>
            <button type="button" className="or" onClick={keep}>
              Keep it
            </button>
          </p>
        </>
      ) : (
        <button
          ref={button}
          type="button"
          className="plain"
          onClick={() => {
            setCannot("");
            setRead(answers);
          }}
        >
          Delete this question
        </button>
      )}
      <Cannot says={cannot} />
    </div>
  );
}

/** The question mark in the middle of words. It is filled when somebody has asked or answered since this page was opened. */
export function Mark({ q }: { q: Question }) {
  const { isNew } = useHere();
  return (
    <span className={isNew(q) ? "mark new" : "mark"} aria-hidden>
      ?
    </span>
  );
}
