// What every command is told, and what several of them say or ask.

import { type Kept, type News, SHORT } from "../links/index.ts";
import type { Said } from "./beside.ts";

/** Where a command is run: it is told everything that isn't in the project. */
export type Around = {
  folder: string;
  /** Somebody's home folder. Their own key stands there. */
  home: string;
  today: () => string;
  say: (text: string) => void;
  complain: (text: string) => void;
  /** Only there when somebody is, who can say yes. */
  ask?: (question: string) => Promise<boolean>;
  /** One line that somebody pastes, or that another program hands over. */
  paste: (question: string) => Promise<string>;
  /** Starts their browser with an address of this computer. Other programs can read that address, so no key may stand in it. */
  browse?: (address: string) => Promise<void>;
  /** Starts the app once more, with these words behind it, and hears the first thing that the other one says. That one goes on when this command is over. */
  beside?: (args: readonly string[]) => Promise<Said>;
  /** How long a window for them alone waits for its page, and after that has gone, in thousandths of a second. "signsIn": how long somebody has to sign in at the login of a company. */
  window?: { patience?: number; grace?: number; signsIn?: number };
  /** Puts something into their clipboard. */
  copy?: (text: string) => Promise<void>;
  /** What this command has heard of the lists of their maps, by the address of the map, and hasn't said yet. */
  heard?: Map<string, News[]>;
};

/** "yes" can stand behind the command already. When nobody is there who could say it, they read how: "toDoIt" is the whole line to type then. */
export async function isAgreed({ ask, say, complain }: Around, isYes: boolean, question: string, { no, toDoIt }: { no: string; toDoIt: string }): Promise<"yes" | "no" | "nobody"> {
  if (isYes) return "yes";
  if (!ask) {
    complain(`Nobody is here to say yes. ${no} After somebody has read this and said yes: ${toDoIt}`); // an AI reads it too. "To do it without being asked" stood here, and one did it at once
    return "nobody";
  }
  if (await ask(question)) return "yes";
  say(no);
  return "no";
}

/** The short name of a map, with which somebody says in a command which one they mean. */
export const short = ({ address }: Pick<Kept, "address">) => address.slice(0, SHORT);

export const some = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
