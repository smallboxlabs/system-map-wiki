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
  /** As they were when somebody looked last. */
  maps: readonly SentMap[];
  /** The first one that is on the screen. It moves when there are more than fit. */
  from: number;
  /** The map that it is about, by its short name. All of them stand there when this is empty. */
  its: string;
  /** Whether it asks right now if that map should really go. */
  asks: boolean;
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
