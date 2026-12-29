// Core's door. The other parts use what stands here, and nothing behind it.

export { explanationOf } from "./explanation.ts";
export { ended, inARow, sentence } from "./facts.ts";
export { inOneRow, type Level, level, openFor, opensAt, type Pictures, picturesFrom, wayTo, whereSeen } from "./level.ts";
export {
  type AnyPage, type Arrow, type Block, type Item, type Page, type Part, type Read, type Remark, type Section, type Span, type SystemMap, type Texts,
  around, pageAt, partNamed, partsIn,
} from "./map.ts";
export { findPage } from "./names.ts";
export { type Paper, paperOf } from "./paper.ts";
export { type Answer, answer, ask, fileOf, inShort, nameIn, type News, newsSince, type Question, questionsAt, readQuestions, textOf, whoKnows, whoWrites } from "./questions.ts";
export { read, stepsIn } from "./read.ts";
export { dutyOf, type Telling } from "./telling.ts";
