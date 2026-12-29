// What everything on the page has to know: the map, the questions, which of it is open, and what has come since somebody opened it.

import { createContext, use } from "react";
import { partNamed, type Question, type SystemMap } from "../core/index.ts";
import { hrefOf } from "./address.ts";

export type Here = {
  map: SystemMap;
  questions: readonly Question[];
  /** Can others open this wiki too, and see what somebody writes here? */
  shared: boolean;
  /** The name that the team's login gives whoever sits here. Empty when names are typed. */
  you: string;
  /** The page of the map that is open: "arrows/save-this". Nothing is the first page. */
  open: string;
  /** The question that is open there, by its name. */
  question: string;
  /** The part whose inside the picture shows. */
  part: string | null;
  /** Has somebody asked it, or answered it, since this page was opened? */
  isNew: (question: Question) => boolean;
  /** What a step leads to that somebody points at right now. The picture lights it up. */
  lit: readonly string[];
  /** On paper, on whose picture every page of the map is said in full. On the screen there is no such thing. */
  paper: ReadonlyMap<string, string> | null;
};

export const HereContext = createContext<Here | null>(null);
export const useHere = (): Here => use(HereContext)!;

export const titleOf = (map: SystemMap, part: string) => partNamed(map, part)?.title ?? part;

/** Where a link to a page of the map leads: to its address, and on paper to its place there, when it has one. */
export function useLinks() {
  const { paper } = useHere();
  return (page: string, address = `/${page}`) => (!paper ? hrefOf(address) : paper.has(page) ? `#${page}` : undefined);
}

const IN_WORDS = { day: "numeric", month: "long", year: "numeric" } as const;
const DAY = new Intl.DateTimeFormat("en-GB", { ...IN_WORDS, timeZone: "UTC" });
/** "3 December 2026" */
export function dayInWords(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? day : DAY.format(date);
}

/** The day it is for whoever sits here. */
export const todayInWords = (): string => new Intl.DateTimeFormat("en-GB", IN_WORDS).format(new Date());

export const some = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
