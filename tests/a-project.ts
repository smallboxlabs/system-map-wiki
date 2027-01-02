// A project that isn't on a disk, for the tests of whoever uses files.

import type { Texts } from "../src/core/index.ts";
import type { Files } from "../src/files/index.ts";

export type Pretended = Files & { map: Texts; questions: Texts; readings: number; sentTo: string | null };

export function pretend(map: Texts, questions: Texts = {}): Pretended {
  const now = () => ({ map: { ...project.map }, questions: { ...project.questions } });
  const project: Pretended = {
    folder: "nowhere", map: { ...map }, questions: { ...questions }, readings: 0, sentTo: null, addressStands: "nowhere",
    look: () => JSON.stringify(now()),
    read: async () => {
      project.readings++;
      return now();
    },
    keep: async (make) => {
      const made = make(now());
      if (!("change" in made)) return made;
      const { file, becomes } = made.change;
      if (becomes === null) delete project.questions[file];
      else project.questions[file] = becomes;
      return made;
    },
    address: async () => project.sentTo,
    version: async () => null,
    onItsWay: async () => null,
    keepAddress: async (address) => void (project.sentTo = address),
    askAt: async () => null,
    keepAskAt: async () => {},
  };
  return project;
}
