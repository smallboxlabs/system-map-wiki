// A map that goes out of the house, and one that comes in. What goes is what the page shows, and nothing that nobody would see. And before it goes,
// somebody should know who is named in it, and what leads into their own network. This finds what has a place of its own on a map. What the words
// themselves give away, only a person can tell.

import { onlyFacts, splitPage } from "./facts.ts";
import { formatFor } from "./its-format.ts";
import { allPages, type Kind, type Remark, type SystemMap, type Texts } from "./map.ts";
import { linksFrom, onlyWhatIsSeen } from "./markdown.ts";
import { type Answer, clean, fileOf, nameIn, type Question, readQuestions } from "./questions.ts";
import { asSeen, INSTRUCTIONS, onlyWords, read } from "./read.ts";
import { onlySeen } from "./unseen.ts";
import { notYetAsked } from "./worth-a-look.ts";

export type Names = {
  /** In the order in which they come, each once. */
  people: string[];
  /** Web addresses, the ones to write a mail to, and those that are only numbers. */
  addresses: string[];
  /** Folders and files of the project. */
  code: string[];
};

const ADDRESS = /https?:\/\/[^\s<>()[\]"'`]+|[\p{L}\d._%+-]+@[\p{L}\d-]+(?:\.[\p{L}\d-]+)+|(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}(?!\d|\.\d)(?::\d+)?/giu;

/** The files of a map, and the questions at it. */
type Files = { map: Texts; questions: Texts };

/** What stands in the place of a name, and of an answer, that stays here. So everybody sees that there is one. */
const SOMEBODY = "Somebody";
const LEFT_OUT = "What this answer says was left out when the map was sent.";

/**
 * The files for somebody who isn't in the team. The address of its wiki stays here: nobody else could open it. And so does everything that somebody can
 * have written into a file, and that no page shows. Who has asked something, and what people have answered, goes only "withAnswers", also without the
 * names, and how the team makes and keeps its map only "withInstructions".
 */
export function forOthers({ map: texts, questions }: Files, { withAnswers, withNames = true, withInstructions = false }: { withAnswers: boolean; withNames?: boolean; withInstructions?: boolean }): Files {
  const { map } = read(texts);
  const { name, opens, responsible, keptBy, places } = map;
  const groups = map.groups.length > 0 && { groups: Object.fromEntries(map.groups.map((g) => [g.name, g.title])) };
  const [settings, itsPlaces, words] = [texts["map.json"], texts["places.json"], texts["words.md"]];
  const pages = allPages(map).map((p) => p.page);
  const go = withInstructions && map.instructions ? [...pages, INSTRUCTIONS] : pages;
  const itsWords = (page: string) => {
    const text = asSeen(texts[`${page}.md`]!);
    const { bodyAt } = splitPage(text);
    const top = text.slice(0, bodyAt);
    return (page === INSTRUCTIONS ? top : onlyFacts(page.slice(0, page.indexOf("/")) as Kind, top)) + onlyWhatIsSeen(text.slice(bodyAt), linksFrom(page, (to) => pages.includes(to) || to === INSTRUCTIONS));
  };
  return {
    map: {
      ...(settings !== undefined && { "map.json": onlyThis(settings, { format: formatFor(map), name, opens, responsible, keptBy, ...groups }) }),
      ...(itsPlaces !== undefined && { "places.json": onlyThis(itsPlaces, places) }),
      ...(words !== undefined && { "words.md": onlyWords(onlyWhatIsSeen(asSeen(words), () => null)) }),
      ...Object.fromEntries(go.map((page) => [`${page}.md`, itsWords(page)])),
    },
    questions: Object.fromEntries(readQuestions(questions).questions.map((asked) => {
      const { at, answers, ...q } = !withAnswers ? withoutTalk(asked) : withNames ? asked : withoutNames(asked);
      return [fileOf(asked), onlyThis(questions[fileOf(asked)]!, { at, ...said(q), answers: answers.map(said) })];
    })),
  };
}

/** Were these sent with who has asked them, and what people have answered? */
export const hasTheTalk = (questions: readonly Question[]): boolean => questions.some((q) => [q, ...q.answers].some(({ who }) => who !== SOMEBODY));

const withoutNames = (q: Question): Question => ({ ...q, who: SOMEBODY, answers: q.answers.map((a) => ({ ...a, who: SOMEBODY })) });
const withoutTalk = (q: Question): Question => ({ ...q, who: SOMEBODY, answers: q.answers.map(({ day }) => ({ who: SOMEBODY, day, words: LEFT_OUT })) });
const said = ({ who, day, words }: Answer): Answer => ({ who: onlySeen(who), day, words: onlySeen(words) });

/** A file of JSON in which nothing else stands. When that is so already, it stays as somebody has written it. */
function onlyThis(text: string, its: object): string {
  const bare = (json: string) => json.replace(/\s+/g, "");
  return bare(text) === bare(JSON.stringify(its)) ? text : `${JSON.stringify(its, null, 2)}\n`;
}

/** What of a map doesn't go, although the team can see it. */
export const whatStays = (map: SystemMap, { withInstructions = false } = {}): string[] => [
  ...(map.instructions && !withInstructions ? ["the instructions for whoever keeps the map"] : []),
  ...(map.wiki ? ["the address of your wiki"] : []),
  ...(allPages(map).some((p) => p.knownFrom.length) ? ["how you know some of it"] : []),
];

/** What goes with these questions only when somebody wishes it. */
export const talkAt = (questions: readonly Question[]): string[] => [
  ...(questions.length ? ["who has asked"] : []),
  ...(questions.some((q) => q.answers.length) ? ["what people have answered"] : []),
];

/**
 * What somebody sees who has got a map. Nothing in it leads to a wiki of whoever sent it. What is "wrong" isn't theirs to mend, but it says what they don't
 * see: a newer version of this app can have written it, or another program. A stranger can have written all of it, with anything.
 */
export function readSent({ map: texts, questions }: Files): { map: SystemMap; questions: Question[]; wrong: Remark[]; look: Remark[] } {
  const [{ map, wrong, look }, asked] = [read(texts), questionsSent(questions)];
  const inIts = (folder: string, all: readonly Remark[]) => all.map(({ file, line, says }) => ({ file: nameIn(`${folder}/${file}`), line, says: nameIn(says) }));
  return {
    map: { ...map, wiki: "" },
    questions: asked.questions,
    wrong: [...inIts("system-map", wrong), ...inIts(".system-map-wiki", asked.wrong)],
    look: inIts("system-map", notYetAsked(look, asked.questions)),
  };
}

/** Only the questions that came along with such a map. */
export function questionsSent(texts: Texts): { questions: Question[]; wrong: Remark[] } {
  const asTyped = ({ who, words }: Answer) => ({ who: nameIn(who), words: clean(words) });
  const { questions, wrong } = readQuestions(texts);
  return { questions: questions.map((q) => ({ ...q, ...asTyped(q), answers: q.answers.map((a) => ({ ...a, ...asTyped(a) })) })), wrong };
}

/** "texts" is everything that goes, as it stands in the files. */
export function whatItNames(map: SystemMap, questions: readonly Question[], texts: readonly Texts[]): Names {
  const each = (all: readonly string[]) => [...new Set(all.map(nameIn).filter(Boolean))];
  const asked = questions.flatMap((q) => [q.who, ...q.answers.map((a) => a.who)]);
  return {
    people: each([map.responsible, map.keptBy, ...map.parts.map((p) => p.talkTo), ...asked]).filter((name) => name !== SOMEBODY && !/^nobody\b/i.test(name)),
    addresses: each(texts.flatMap((of) => Object.values(of)).flatMap((text) => text.match(ADDRESS) ?? []).map((a) => a.replace(/[.,;:!?*_~]+$/, ""))),
    code: each(map.parts.flatMap((p) => p.code)),
  };
}
