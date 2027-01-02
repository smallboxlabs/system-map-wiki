// Claude Code starts one file of an add-on, and this is it. It brings the menu, and what every Claude hears when a talk begins.

import type { Register } from "claude-code";
import { menu } from "./menu.tsx";
import { whatAMapIs } from "./what-a-map-is.ts";

export const register: Register = (on) => {
  menu(on);
  whatAMapIs(on);
};
