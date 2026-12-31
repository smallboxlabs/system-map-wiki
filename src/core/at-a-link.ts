// What people ask at a link. It stands there piece by piece, because many people can write at the same time, and nobody can change what somebody else
// has said. Here the pieces become questions again, together with those that came along with the map, and what somebody does there becomes steps.
// Everybody who has the link can have written a piece, with anything in it.

import type { SystemMap } from "./map.ts";
import { type Answer, type Deed, fileOf, inTheirOrder, isAnswer, NEWER, parsed, PLACE, type Question, signed, textOf, whatComesOf } from "./questions.ts";

/** A question has a name of its own there, and an answer stands at "<question>/<answer>". Without a text, nobody could open it. "nth" says in which order they came. */
export type Piece = { nth: number; at: string; text: string | null };
/** What has to be done there, one after the other. An answer that doesn't say where it goes is for the question that has just gone there. */
export type Step = { question: string } | { answer: string; to?: string } | { remove: string; answers: number };

export type AtALink = {
  /** What came along with the map, and what people have asked and answered there since, the oldest first. */
  questions: Question[];
  /** The ones that came along, by their ids. Whoever opens the link always sees them, until the map is sent again without them. */
  along: ReadonlySet<string>;
  /** Where each question stands there, by its id: under which name, and with how many answers. That can be several places, and for one that came along none. */
  stands: ReadonlyMap<string, readonly { name: string; answers: number }[]>;
  /** What nobody can read: the questions as somebody would delete them, and how many answers. */
  unread: { questions: { delete: string; answers: number }[]; answers: number };
};

const ID = /^(?=.{1,100}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;
const isUnder = (name: string) => ({ at }: Piece) => at.startsWith(`${name}/`);

export function atALink(came: readonly Question[], pieces: readonly Piece[]): AtALink {
  const all = new Map(came.map((q) => [q.id, q]));
  const along = new Set(all.keys());
  const stands = new Map<string, { name: string; answers: number }[]>();
  const unread: AtALink["unread"] = { questions: [], answers: 0 };
  for (const { at: name, text } of pieces.filter(({ at }) => !at.includes("/"))) {
    const [question, answers] = [questionIn(text), pieces.filter(isUnder(name)).length];
    if (!question) {
      unread.questions.push({ delete: name, answers });
      continue;
    }
    let { id } = question;
    while (all.has(id) && !isTheSame(all.get(id)!, question)) id += name.slice(0, 6).toLowerCase(); // somebody has given two of them the same name. Then the later one has a longer one
    if (!all.has(id)) all.set(id, { ...question, id });
    stands.set(id, [...(stands.get(id) ?? []), { name, answers }]);
  }
  const questions = [...all.values()].map((q) => {
    const its = pieces.filter((p) => stands.get(q.id)?.some(({ name }) => isUnder(name)(p)));
    const answers = its.flatMap(({ text }) => answerIn(text) ?? []);
    unread.answers += its.length - answers.length;
    return answers.length ? { ...q, answers: [...q.answers, ...answers] } : q;
  });
  return { questions: inTheirOrder(questions), along, stands, unread };
}

/** Before somebody answers one that came along, a copy of it goes there. The name of whoever asked can have been left out in between. */
const isTheSame = (a: Question, b: Question) => a.at === b.at && a.words === b.words;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** What nobody could have saved here, such as a name with a thousand letters, isn't read either. */
function answerIn(text: string | null): Answer | null {
  const its = parsed(text ?? "");
  if (!isAnswer(its) || !DAY.test(its.day)) return null;
  const said = signed(its);
  return "cannot" in said ? null : said;
}

function questionIn(text: string | null): Question | null {
  const [said, its] = [answerIn(text), parsed(text ?? "") as { id?: unknown; at?: unknown } | null];
  return said && typeof its?.id === "string" && ID.test(its.id) && typeof its.at === "string" && PLACE.test(its.at) ? { id: its.id, at: its.at, ...said, answers: [] } : null;
}

const pieceOf = ({ id, at, answers: _, ...said }: Question) => JSON.stringify({ id, at, ...said });

/** What comes of it when somebody asks, answers or deletes there, and what has to be done for it. Without a question, it was one that nobody can read. */
export function stepsFor(map: SystemMap, { questions, along, stands, unread }: AtALink, deed: Deed, when: { day: string; moment: string; version?: number }): { question?: Question; steps: Step[] } | { cannot: string } {
  const hidden = "delete" in deed && unread.questions.find((q) => q.delete === deed.delete);
  if (hidden) return hidden.answers === deed.answers ? { steps: [{ remove: hidden.delete, answers: hidden.answers }] } : { cannot: NEWER };
  const made = whatComesOf(map, Object.fromEntries(questions.map((q) => [fileOf(q), textOf(q)])), deed, when);
  if ("cannot" in made) return { cannot: made.cannot };
  const { question } = made;
  const places = stands.get(question.id) ?? [];
  if ("at" in deed) return { question, steps: [{ question: pieceOf(question) }] };
  if ("to" in deed) {
    const answer = JSON.stringify(question.answers.at(-1));
    return { question, steps: places[0] ? [{ answer, to: places[0].name }] : [{ question: pieceOf(question) }, { answer }] };
  }
  if (along.has(question.id)) return { cannot: "This question came along with the map, so it stays at the link until the map is sent again without it." };
  return { question, steps: places.map(({ name, answers }) => ({ remove: name, answers })) };
}
