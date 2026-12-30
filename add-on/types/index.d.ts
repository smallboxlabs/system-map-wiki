/** A map that somebody has sent, as "system-map-wiki links --json" says it. It has no link in it. */
export type SentMap = {
  /** Its short name, such as 7KpXw2R. */
  short: string;
  name: string;
  /** The day on which it was sent, such as 2026-12-30. */
  day: string;
  /** What is wrong with it, or nothing. */
  wrong: string;
};

export type Menu = {
  /** Nothing of it is there before somebody has typed /maps, and after they have hidden it. */
  shows: "nothing" | "button" | "list";
  /** As they were when somebody looked last. */
  maps: readonly SentMap[];
  /** The first one that is on the screen. It moves when there are more than fit. */
  from: number;
  /** What it is doing right now, or what went wrong. */
  says: string;
};

declare module "claude-code" {
  interface PluginState {
    "system-map": { menu: Menu };
  }
}
