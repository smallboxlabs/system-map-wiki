// The way from the wiki on somebody's own computer to the one that their team shares.

import { useHere } from "./here.ts";

/** It opens in another window, so nothing is lost that somebody has typed here. "at" is a page of the map: "arrows/save-this". */
export function TheTeams({ at }: { at: string }) {
  const { map } = useHere();
  return (
    <a href={`${map.wiki}/${at}`} target="_blank" rel="noreferrer">
      your team's wiki
    </a>
  );
}
