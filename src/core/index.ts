// Core's door. The other parts use what stands here, and nothing behind it.

export { explanationOf, NOT_WHOLE, wordsOnPage } from "./explanation.ts";
export { dayInWords, ended, inARow, sentence } from "./facts.ts";
export { forOthers, type Names, readSent, talkAt, whatItNames, whatStays } from "./give-away.ts";
export { inOneRow, type Level, level, numbersIn, openFor, opensAt, type Pictures, picturesFrom, seenIn, wayTo } from "./level.ts";
export {
  type AnyPage, type Arrow, type Block, type Item, type Known, type Page, type Part, type Read, type Remark, type Section, type Span, type SystemMap, type Texts,
  around, named, pageAt, partNamed, partsIn, placeOf,
} from "./map.ts";
export { findPage } from "./names.ts";
export { type Paper, paperOf } from "./paper.ts";
export { pictureOf } from "./picture.ts";
export { type Answer, answer, ask, fileOf, inShort, nameIn, type News, newsSince, type Question, questionsAt, readQuestions, textOf, whoKnows, whoWrites } from "./questions.ts";
export { read, stepsIn } from "./read.ts";
export { dutyOf, type Telling } from "./telling.ts";
export { onlySeen } from "./unseen.ts";
