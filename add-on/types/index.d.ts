/** A map that somebody has sent, as "system-map-wiki links --json" says it. It has no link in it. */
export type SentMap = {
  /** Its short name, such as 7KpXw2R. */
  short: string;
  name: string;
  /** The day on which it was sent, such as 2026-12-30. */
  day: string;
  /** What is wrong with it, or nothing. */
  wrong: string;
  /** How many questions are open there, and how much came since they have opened it last. Null, when nobody can ask there yet. */
  asked: { questions: number; new: number } | null;
};

/** What stands about one link to such a map, as "system-map-wiki links <short name> --json" says it. The link itself isn't in it. */
export type ItsLink = {
  /** With it the app knows which one is meant. It opens nothing. */
  id: string;
  name: string;
  /** One of the two that have no name of their own: the one to read, and the one to ask. */
  isUsual: boolean;
  mayAsk: boolean;
  /** The day on which it was made. */
  day: string;
  /** Its last day, or null. */
  until: string | null;
  /** How many open questions have come with it. */
  questions: number;
  /** Not at a hub that knows only one link to each map. */
  canEnd: boolean;
};

export type Menu = {
  /** As they were when somebody looked last. */
  maps: readonly SentMap[];
  /** The first one that is on the screen. It moves when there are more than fit. */
  from: number;
  /** The map that it is about, by its short name. All of them stand there when this is empty. */
  its: string;
  /** What stands there about that map: what can be done with it, all its links, one of them, a field for the name of a new one, or the question whether something should really go. */
  page: "" | "links" | "link" | "new" | "new to ask" | "end" | "delete";
  /** Its links. Null, as long as nobody has looked. */
  links: readonly ItsLink[] | null;
  /** The first one of these that is on the screen. */
  linksFrom: number;
  /** The link that it is about, by its id. */
  link: string;
  /** The name that somebody has typed for a new link. */
  name: string;
  /** Where the arrow stands: at the short name of a map, at the id of a link, or at what else can be chosen. */
  at: string;
  /** What it is doing right now, or what went wrong. */
  says: string;
};

declare module "claude-code" {
  interface PluginState {
    "system-map": { menu: Menu };
  }
}
