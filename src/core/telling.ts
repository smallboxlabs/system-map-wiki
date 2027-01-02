// What there is to say about one picture of the map, and in which order. The explanation for an AI says it as text, and a PDF on paper. Nobody is
// named in it who has asked, answered or knows something, because people take both out of the wiki.

import { type Circle, circleIn, circlesOf } from "./circles.ts";
import { ended, inARow, sentence } from "./facts.ts";
import { influenceOf } from "./influence.ts";
import { asTheyStand, level, openFor, opensAt, wayTo } from "./level.ts";
import { around, type Arrow, type Event, pageAt, type Part, partNamed, type SystemMap } from "./map.ts";
import { clean, type Question, questionsAt } from "./questions.ts";
import { stepsIn } from "./read.ts";

export type Telling = {
  /** The part whose inside the picture shows. */
  part: Part;
  /** The pictures from the outermost one to this one. */
  way: Part[];
  /** The boxes in it, and those that stand around it. They come as they stand in the picture. */
  boxes: Part[];
  aroundIt: Part[];
  /** Who asks whom, in words, and the facts of that arrow. First come those that the words of the picture lead through, then those of the map's first page, and then the others. */
  arrows: { arrow: Arrow; ends: string; facts: string[] }[];
  /** Where arrows of this picture lead back to where they began, the short ways first. */
  circles: Circle[];
  stories: Event[];
  /** What people have asked there. First stands the question, and then every answer, each after a line that says what it is. */
  asked: { question: Question; said: { by: string; words: string }[] }[];
};

/** What the pages of the map are called for somebody who sees only the picture. */
export const CALLED = { parts: "box", arrows: "arrow", events: "story" };

export const dutyOf = ({ responsibleFor, whatItIs, note }: Part): string => [responsibleFor && ended(`responsible for ${responsibleFor}`), whatItIs && ended(whatItIs), note && sentence(note)].filter(Boolean).join(" ");

/** What stands in front of what an arrow gets. When one thing changes another, nothing comes back. */
export const whatItGets = ({ sign }: Arrow): string => (sign ? "What is different then" : "What comes back");

export function tellingOf(map: SystemMap, questions: readonly Question[], name: string): Telling {
  const seen = level(map, name);
  const part = partNamed(map, name)!;
  const title = (its: string) => partNamed(map, its)?.title ?? its;
  const partsOf = (inside: boolean) => asTheyStand(map, name, seen.boxes.filter((b) => b.inside === inside).map((b) => partNamed(map, b.part)!));

  /** An arrow can end at something inside a box of the picture. Then it is named, and the box too. */
  const end = (box: string, parts: readonly string[]) => {
    const inThere = box === name ? [] : parts.filter((p) => p !== box && around(map, p).some((x) => x.name === box));
    return inThere.length ? `${inARow(inThere.map(title))} (inside ${title(box)})` : title(box);
  };
  const told = [part, partNamed(map, opensAt(map))!].flatMap((p) => stepsIn(p.before)).flatMap((s) => s.at);
  const first = new Map(told.map((page, i) => [page, i] as const).reverse());
  const nth = ({ arrow }: { arrow: string }) => first.get(arrow) ?? told.length;
  const arrows = seen.arrows.toSorted((a, b) => nth(a) - nth(b)).map(({ arrow: page, from, to }) => {
    const arrow = pageAt(map, page) as Arrow;
    const facts = [...influenceOf(map, arrow), arrow.note && sentence(arrow.note), arrow.when && `When: ${ended(arrow.when)}`, arrow.gets && `${whatItGets(arrow)}: ${ended(arrow.gets)}`, arrow.aside ? "It is beside the main way." : ""];
    return { arrow, ends: `${inARow(from.map((f) => end(f, arrow.from)))} → ${end(to, [arrow.to])}`, facts: facts.filter(Boolean) };
  });

  const boxes = partsOf(true);
  const drawn = [part.page, ...boxes.map((p) => p.page), ...seen.arrows.map((a) => a.arrow)];
  const stories = map.events.filter((e) => openFor(map, e) === name || e.steps.some((s) => s.at.some((page) => drawn.includes(page))));
  const closed = new Map(seen.boxes.flatMap((b) => b.pages.filter((page) => page !== `parts/${b.part}`).map((page) => [page, b.part] as const)));
  const asked = questionsAt(questions, [part.page, ...seen.boxes.flatMap((b) => b.pages), ...seen.arrows.map((a) => a.arrow), ...stories.map((e) => e.page)]).map((question) => {
    const [place, box] = [pageAt(map, question.at)!, closed.get(question.at)];
    const by = `At the ${CALLED[place.kind]} "${place.title}"${box ? `, inside ${title(box)}` : ""}:`;
    const answers = question.answers.map((a, i) => ({ by: i ? "And then:" : "Somebody has answered:", words: clean(a.words) }));
    return { question, said: [{ by, words: clean(question.words) }, ...(answers.length ? answers : [{ by: "Nobody has answered yet.", words: "" }])] };
  });
  return { part, way: wayTo(map, name), boxes, aroundIt: partsOf(false), arrows, circles: circlesOf(map).filter((its) => circleIn(seen, its)), stories, asked };
}
