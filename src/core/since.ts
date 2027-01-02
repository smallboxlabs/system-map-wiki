// What is different on a map since somebody was here last.

import { allPages, type AnyPage, named, type SystemMap } from "./map.ts";
import { factAs, type Thing, thingsOn } from "./things.ts";

/** What stood on a map, in numbers only: one for the name of each page, and behind it one for each thing that it said. Nobody gets the words back from them. */
export type AsItWas = Readonly<Record<string, readonly string[]>>;

/** How these numbers are made. When something here begins to make others of the same words, this goes up, or everything would look different to whoever comes back. */
export const COUNTED_AS = 1;

/** The same words always have the same number, and two others hardly ever have the same one. */
function numberOf(words: string): string {
  let its = 0x811c9dc5;
  for (let i = 0; i < words.length; i++) its = Math.imul(its ^ words.charCodeAt(i), 0x01000193);
  return (its >>> 0).toString(36);
}

const numberOfThing = ({ fact, words }: Thing) => numberOf(fact ? factAs(fact, words) : words);
const numbersOn = (page: AnyPage) => [...new Set(thingsOn(page).map(numberOfThing))];
const nameOf = (page: AnyPage) => numberOf(page.page);

/** What the words of the map mean stands beside its pages. No page has this name, because each of them stands in a folder. */
const WORDS = numberOf("words");
type Word = SystemMap["words"][number];
const numberOfWord = ({ word, means }: Word) => numberOf(factAs(word, means));

export const asItIs = (map: SystemMap): AsItWas => Object.fromEntries([...allPages(map).map((page) => [nameOf(page), numbersOn(page)]), [WORDS, map.words.map(numberOfWord)]]);

/** The same, but somebody has seen this page as it is now. Without a page they have read what the words of the map mean by now, and that something is gone. */
export function withThisAsItIs(was: AsItWas, map: SystemMap, page?: AnyPage): AsItWas {
  if (page) return { ...was, [nameOf(page)]: numbersOn(page) };
  const there = new Set(allPages(map).map(nameOf));
  return { ...Object.fromEntries(Object.entries(was).filter(([name]) => there.has(name))), [WORDS]: map.words.map(numberOfWord) };
}

/** What is different, in the order of the map. Of a page that is gone nobody knows more than that it was there. */
export type Differences = { pages: { page: AnyPage; isNew: boolean }[]; words: Word[]; gone: number };

export function differentSince(map: SystemMap, was: AsItWas): Differences {
  const now = asItIs(map);
  const meant = new Set(named(was, WORDS));
  const isAsItWas = (page: AnyPage) => {
    const [before, its] = [named(was, nameOf(page)), now[nameOf(page)]!];
    return before?.length === its.length && its.every((number) => before.includes(number));
  };
  return {
    pages: allPages(map).filter((page) => !isAsItWas(page)).map((page) => ({ page, isNew: !named(was, nameOf(page)) })),
    words: map.words.filter((word) => !meant.has(numberOfWord(word))),
    gone: Object.keys(was).filter((name) => !Object.hasOwn(now, name)).length,
  };
}

/** What is new on a page, as the page shows it: pieces of the map, and facts as factAs() gives them. "lost" is how many things went that stood there. Null: the page is new itself. */
export type New = { its: ReadonlySet<object | string>; lost: number };
export function newOn(page: AnyPage, was: AsItWas): New | null {
  const before = named(was, nameOf(page));
  if (!before) return null;
  const all = thingsOn(page);
  const now = all.map(numberOfThing);
  return { its: new Set(all.filter((_, i) => !before.includes(now[i]!)).map(({ its }) => its)), lost: before.filter((number) => !now.includes(number)).length };
}
