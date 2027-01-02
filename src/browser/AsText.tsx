// The whole map as plain text, on a page where nothing else stands. An AI that can open pages reads all of it there at once, and a person can copy it. It says the same as the file
// that somebody saves. And how somebody sees the map, in the same way.

import { type ReactNode, useEffect, useRef, useState } from "react";
import { hrefOf } from "./address.ts";
import { copyWords, saveWords } from "./clipboard.ts";
import { useHere } from "./here.ts";
import { whileInSight } from "./in-sight.ts";
import { useLooksFile } from "./LooksAsFile.tsx";
import type { OneFile } from "./server.ts";
import { wholeMap } from "./whole-map.ts";

/** "under" is where on the map somebody has come from, and "back" brings them there. "children" is what they have to know first. */
type Around = { under: string; back: () => void; children: ReactNode };

export function AsText({ under, back, children }: Around) {
  const here = useHere();
  const [its, setIts] = useState<OneFile | null>(null);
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
  const text = its && "text" in its ? its.text : null;
  return (
    <OnlyText under={under} back={back} first={children} title={`${here.map.name}, as text`} text={text} onCopied={here.onTaken} isCopied="Copied. Paste it into a chat.">
      {its && "cannot" in its && <p>{its.isSilent ? "System Map Wiki doesn't answer. The text comes by itself when it does." : its.cannot}</p>}
    </OnlyText>
  );
}

/** How somebody sees the map now, as a small file: for a program that shows it in the same way, or in another one. */
export function AsSeen({ under, back, children }: Around) {
  const { map } = useHere();
  const { name, text } = useLooksFile();
  return (
    <OnlyText under={under} back={back} first={children} title={`${map.name}, how it looks`} text={text} isCopied="Copied." file={name}>
      <p>It says which map this is, and how you see it now. Of the map itself only names are in it, and nobody can open the map with it.</p>
    </OnlyText>
  );
}

/** What both of them are made of: the way back, a button that copies all of it, and the words. "first" has to be known before them, and "children" stand right above them. With "file" it can also be saved under that name. */
function OnlyText({ title, text, isCopied, onCopied, file, under, back, first, children }: Omit<Around, "children"> & { title: string; text: string | null; isCopied: string; onCopied?: () => void; file?: string; first?: ReactNode; children: ReactNode }) {
  const [says, setSays] = useState("");
  const words = useRef<HTMLPreElement>(null);
  const copies = async () => {
    const did = await copyWords(text!, words.current!);
    if (did) onCopied?.();
    setSays(did ? isCopied : "This browser doesn't let a page copy anything. The text is marked, so you can copy it yourself.");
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
        {text !== null && (
          <button type="button" className="or" onClick={() => void copies()}>
            Copy all of it
          </button>
        )}
        {text !== null && file && (
          <button type="button" className="or" onClick={() => saveWords(text, file)}>
            Save it
          </button>
        )}
        <p role="status">{says}</p>
      </header>
      <main>
        <h1 id="title" tabIndex={-1}>
          {title}
        </h1>
        {first}
        {children}
        {text !== null && <pre ref={words}>{text}</pre>}
      </main>
    </div>
  );
}
