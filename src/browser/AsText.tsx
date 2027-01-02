// The whole map as plain text, on a page where nothing else stands. An AI that can open pages reads all of it there at once, and a person can copy it. It says the same as the file
// that somebody saves.

import { type ReactNode, useEffect, useRef, useState } from "react";
import { hrefOf } from "./address.ts";
import { copyWords } from "./clipboard.ts";
import { useHere } from "./here.ts";
import { whileInSight } from "./in-sight.ts";
import type { OneFile } from "./server.ts";
import { wholeMap } from "./whole-map.ts";

/** "under" is where on the map somebody has come from, and "back" brings them there. "children" is what they have to know first. */
export function AsText({ under, back, children }: { under: string; back: () => void; children: ReactNode }) {
  const here = useHere();
  const [its, setIts] = useState<OneFile | null>(null);
  const [says, setSays] = useState("");
  const words = useRef<HTMLPreElement>(null);
  useEffect(() => {
    let isOld = false;
    const look = async () => {
      const now = await wholeMap(here);
      const isSilent = "cannot" in now && now.isSilent;
      if (!isOld) setIts((had) => (isSilent && had && "text" in had ? had : now));
      return isSilent ? "same" : "over"; // as long as the wiki doesn't answer, this asks again, and what stands here stays
    };
    const stop = whileInSight(look, { soon: 1_000 });
    return () => (stop(), void (isOld = true));
  }, [here.map, here.questions]); // it follows, as the picture does
  const copies = async (text: string) => {
    const isCopied = await copyWords(text, words.current!);
    if (isCopied) here.onTaken();
    setSays(isCopied ? "Copied. Paste it into a chat." : "This browser doesn't let a page copy anything. The text is marked, so you can copy it yourself.");
  };
  return (
    <div className="as-text">
      <header>
        <a
          href={hrefOf(under)}
          onClick={(e) => {
            if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // they want it in another window
            e.preventDefault();
            back();
          }}
        >
          Back to the map
        </a>
        {its && "text" in its && (
          <button type="button" className="or" onClick={() => void copies(its.text)}>
            Copy all of it
          </button>
        )}
        <p role="status">{says}</p>
      </header>
      <main>
        <h1 id="title" tabIndex={-1}>
          {here.map.name}, as text
        </h1>
        {children}
        {its && ("text" in its ? <pre ref={words}>{its.text}</pre> : <p>{its.isSilent ? "System Map Wiki doesn't answer. The text comes by itself when it does." : its.cannot}</p>)}
      </main>
    </div>
  );
}
