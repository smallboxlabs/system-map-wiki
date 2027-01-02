/** A map that somebody has sent, or at which others have let them in, as "system-map-wiki links --json" says it. It has no link in it. */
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
  /** The name under which they are on the list of somebody else's map. Null, when the map is their own. */
  as: string | null;
  /** What they may do there, each in a word: read, ask, change, links, invite, take back, people. */
  can: readonly string[];
  /** What is new on its list, such as who has said yes. The app says it once. */
  news: readonly string[];
};

/** Another spare key of theirs, that waits for its day, as "system-map-wiki links --json" says it beside their maps. */
export type AnotherSpareKey = {
  /** The first day on which it counts, such as 2027-01-30. */
  from: string;
  /** That day has come, and nobody has typed it yet. */
  counts: boolean;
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
  /** Who has made it, when that is somebody else. Empty, when the list has no name for them. */
  by?: string;
  /** Its last day, or null. */
  until: string | null;
  /** How many open questions have come with it. */
  questions: number;
  /** Not at a hub that knows only one link to each map. */
  canEnd: boolean;
};

/** Somebody on the list of a map, or an invitation to which nobody has said yes yet. The invitation itself isn't in it. */
export type Somebody = {
  /** With it the app knows who is meant. It opens nothing. */
  id: string;
  name: string;
  is: "owner" | "person" | "invitation";
  isMe: boolean;
  can: readonly string[];
  /** The same as a sentence goes on: "can read it and ask and answer". */
  says: string;
  day: string;
  until: string | null;
  /** How many open questions have come from them. */
  questions: number;
  /** They have only a browser. There nobody can do more than read and ask. */
  isInABrowser?: boolean;
};

/** Who gets in at a map with a key of their own, as "system-map-wiki people <short name> --json" says it. */
export type OnItsList = {
  me: { can: readonly string[] };
  /** They see everybody, and can change what somebody may do. Without it they see only themselves and whom they have let in. */
  isAll: boolean;
  /** The name with which they invite somebody. */
  from: string;
  news: readonly string[];
  people: readonly Somebody[];
};

export type Menu = {
  /** As they were when somebody looked last. */
  maps: readonly SentMap[];
  /** Somebody has looked, so when no map stands there, there is none. */
  hasLooked: boolean;
  next: AnotherSpareKey | null;
  /** The first one that is on the screen. It moves when there are more than fit. */
  from: number;
  /** The map that it is about, by its short name. All of them stand there when this is empty. */
  its: string;
  /** What stands there about that map: what can be done with it, all its links or its people, one of them, a field for the name of a new one, or the question whether something should really go. */
  page: "" | "links" | "link" | "new" | "new to ask" | "end" | "people" | "person" | "invite" | "invite to change" | "rights" | "take off" | "leave" | "delete";
  /** Its links. Null, as long as nobody has looked. */
  links: readonly ItsLink[] | null;
  /** The link that it is about, by its id. */
  link: string;
  /** Who is on its list. Null, as long as nobody has looked. */
  on: OnItsList | null;
  /** The one that it is about, by their id. */
  person: string;
  /** The first one of its links or its people that is on the screen. */
  behindFrom: number;
  /** The name that somebody has typed for a new link, or for whom they invite. */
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
