/** A map that somebody has sent, as "system-map-wiki links --json" says it. It has no link in it. */
export type SentMap = {
  /** Its short name, such as 7KpXw2R. */
  short: string;
  name: string;
  /** The day on which it was sent, such as 2026-12-30. */
  day: string;
  /** What is wrong with it, or nothing. */
  wrong: string;
  /** How many questions are open at its link to ask, and how much came since they have opened it last. Null, when it has no such link. */
  asked: { questions: number; new: number } | null;
};

export type Menu = {
  /** As they were when somebody looked last. */
  maps: readonly SentMap[];
  /** The first one that is on the screen. It moves when there are more than fit. */
  from: number;
  /** The map that it is about, by its short name. All of them stand there when this is empty. */
  its: string;
  /** What should go, when it asks right now whether it really should: that map, or only its link to ask. */
  asks: "" | "delete" | "throw";
  /** Where the arrow stands: at the short name of a map, or at what else can be chosen. */
  at: string;
  /** What it is doing right now, or what went wrong. */
  says: string;
};

declare module "claude-code" {
  interface PluginState {
    "system-map": { menu: Menu };
  }
}
