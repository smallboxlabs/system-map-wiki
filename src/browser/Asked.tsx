// The questions at one place: what somebody asked, what people have said to it, a field to answer in, and a way to take the question away, for whoever may.

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { type Answer, type By, dayInWords, inShort, named, type Question, whoKnows } from "../core/index.ts";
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
const WHO_DELETES = "When the map has the answer, whoever has sent it deletes this question.";

const inARow = (names: string[]) => [names.slice(0, -1).join(", "), names.at(-1)].filter(Boolean).join(" or ");

function One({ q, isOpen, doing }: { q: Question; isOpen: boolean; doing: Doing }) {
  const here = useHere();
  const { map, questions, ways, link, number, isMine } = here;
  const isAlong = link?.along.has(q.id) === true;
  const first = inShort(q.words);
  const more = q.words.startsWith(first) ? q.words.slice(first.length).trim() : q.words; // what stands above already isn't said twice, when the words begin with it
  const isThere = questions.some((x) => x.id === q.id);
  const isOlder = [q, ...q.answers].some(({ version }) => isBefore(version, number));
  const canTakeBack = link !== null && !link.canDelete && !isAlong && isMine(q);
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
          {isOlder && <p className="quiet">{`This is version ${number} by now.`}</p>}
          {!isThere ? (
            <TooLate says="Somebody has deleted this question in the meantime, so your answer can't be saved here." words={doing.typed.words(q.id)} onTaken={() => doing.typed.onWords(q.id, "")} />
          ) : (
            <>
              {!q.answers.length && <p className="quiet">{`Who would know: ${inARow(whoKnows(map, q.at))}.`}</p>}
              {ways && (canAsk(here) || doing.typed.words(q.id)) && <Reply q={q} ways={ways} doing={doing} />}
              {ways && (!link || link.canDelete) && (isAlong ? <p className="quiet">{CAME_ALONG}</p> : <Away q={q} says={deleting(q)} ways={ways} doing={doing} />)}
              {ways && canTakeBack && <Away q={q} says={q.answers.length ? null : TAKING_BACK} ways={ways} doing={doing} />}
              {link && !link.canDelete && !isAlong && !canTakeBack && q.answers.length > 0 && <p className="quiet">{WHO_DELETES}</p>}
            </>
          )}
        </>
      )}
    </div>
  );
}

/** The place of an answer on the page. */
export const answerAt = (question: string, nth: number) => `${question}.${nth}`;

/** Had they an older version of the map in front of them than the one that stands here now? */
const isBefore = (version: number | undefined, number: number | null): boolean => version !== undefined && number !== null && version < number;

/** Whose name that is. Anybody with a link can type any name, so whoever stands on the list looks different. */
const WHOSE: Record<By, string> = { owner: "owner of the map", list: "invited", typed: "only typed, so it can be somebody else" };

/** Who said it, on which day, about which version when that was an older one, and the words as they were typed. */
function Said({ id, by: { who, by, day, version, words } }: { id?: string; by: Answer }) {
  const { number } = useHere();
  return (
    <div id={id} className={id ? "said answer" : "said"} tabIndex={-1}>
      <p className="by">
        <b>{who}</b>
        {by && ` (${WHOSE[by]})`}, <time dateTime={day}>{dayInWords(day)}</time>
        {isBefore(version, number) && `, about version ${version}`}
      </p>
      {words && <p className="words">{words}</p>}
    </div>
  );
}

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

/** The place has gone while somebody was typing there. The words stay until they are taken away. */
export const TooLate = ({ says, words, onTaken }: { says: string; words: string; onTaken: () => void }) => (
  <div className="late" role="alert">
    <p>{says} These are your words:</p>
    <blockquote className="words">{words}</blockquote>
    <button type="button" className="or" onClick={onTaken}>
      Throw them away
    </button>
  </div>
);

/** What the first click says, what somebody reads then, and the second click. */
type Says = { first: string; then: string; second: string };

const deleting = ({ who, answers: { length: n } }: Question): Says => ({
  first: "Delete this question",
  then: `${who} asked this${n ? `, and ${n === 1 ? "its answer goes" : `its ${n} answers go`} with it. What isn't on the map yet is lost.` : ". Nobody has answered yet."}`,
  second: "Delete it",
});
const TAKING_BACK: Says = { first: "Take this question back", then: "You asked this in this browser, and nobody has answered yet. Somebody may have read it already.", second: "Take it back" };
const IT_STAYS = "You asked this, and somebody has answered, so it stays. When the map has the answer, whoever has sent the map deletes the question.";

/** A question goes with a second click, and before that one stands what goes with it. When somebody adds something in between, it begins again. Without "says" whoever has asked it can't take it back any more, and reads why. */
function Away({ q, says, ways, doing }: { q: Question; says: Says | null; ways: Ways; doing: Doing }) {
  const answers = q.answers.length;
  const [read, setRead] = useState<number | null>(null); // how many answers stood there at the first click
  const [cannot, setCannot] = useState("");
  const [all, button, sentence] = [useRef<HTMLDivElement>(null), useRef<HTMLButtonElement>(null), useRef<HTMLParagraphElement>(null)];
  const isAsking = says !== null && read === answers;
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

  if (!says && !cannot) return <p className="quiet">{IT_STAYS}</p>;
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
            {says.then}
          </p>
          <p className="two">
            <button type="button" className="do" onClick={() => void remove()}>
              {says.second}
            </button>
            <button type="button" className="or" onClick={keep}>
              Keep it
            </button>
          </p>
        </>
      ) : (
        says && (
          <button
            ref={button}
            type="button"
            className="plain"
            onClick={() => {
              setCannot("");
              setRead(answers);
            }}
          >
            {says.first}
          </button>
        )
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
