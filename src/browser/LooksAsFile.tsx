// How somebody sees the map, as a small file: they keep it, or give it to another program. And one that an AI or somebody else has written counts here as if they had chosen all of it themselves.

import { type ChangeEvent, useId, useState } from "react";
import { hrefOf } from "./address.ts";
import { saveWords } from "./clipboard.ts";
import { Cannot, ChooseAFile } from "./Fields.tsx";
import { wordsIn } from "./from-a-file.ts";
import { useHere } from "./here.ts";
import { onThisMap } from "./looks.ts";
import { asAFile, fileOfLooks, fromALooksFile, isFor, type LooksFile } from "./looks-file.ts";
import { ADDRESS } from "./sent.ts";
import { AS_SEEN } from "./where.ts";

/** What stands in the file now, and what it is called. A map that somebody has opened from a file stands nowhere, so the file names no place for it. */
export function useLooksFile(): { name: string; text: string } {
  const { map, looks, sent } = useHere();
  const of = ADDRESS ? `${window.location.origin}/${ADDRESS}` : sent ? "" : window.location.origin;
  return { name: fileOfLooks(map.name), text: asAFile({ of, name: map.name }, onThisMap(map, looks)) };
}

export function LooksAsFile() {
  const { map, looks, onLooks } = useHere();
  const its = useLooksFile();
  const id = useId();
  const [words, setWords] = useState("");
  const [cannot, setCannot] = useState("");
  const [used, setUsed] = useState<LooksFile | null>(null);

  const take = (said: string, what: string): boolean => {
    const file = fromALooksFile(said);
    setCannot(file ? "" : `${what} doesn't say how a map looks.`);
    setUsed(file);
    if (file) {
      setWords("");
      onLooks(file.looks);
    }
    return file !== null;
  };
  const types = ({ target, nativeEvent }: ChangeEvent<HTMLTextAreaElement>) => {
    if (take(target.value, "This")) return;
    setWords(target.value);
    if (!(nativeEvent as InputEvent).inputType?.startsWith("insertFrom")) setCannot(""); // they are still typing
  };
  const takeFile = async (file: File) => {
    const said = await wordsIn(file);
    if (typeof said === "string") take(said, "This file");
    else setCannot(said.cannot);
  };
  const isNow = used !== null && looks === used.looks; // and not any more, when they have changed something since
  return (
    <details className="words-here as-a-file">
      <summary>As a file</summary>
      <form onSubmit={(e) => e.preventDefault()}>
        <p>A small file can say how somebody sees the map. Save yours, or open one that an AI or somebody else has written: how a household sees it, or how a bank does.</p>
        <div className="two">
          <button type="button" className="or" onClick={() => saveWords(its.text, its.name)}>
            Save how it looks
          </button>
          <a href={hrefOf(`/${AS_SEEN}`)}>See it as text</a>
        </div>
        <label htmlFor={`${id}words`}>Paste one here, and the map looks like that</label>
        <textarea id={`${id}words`} rows={2} value={words} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} onChange={types} />
        <div className="two">
          <ChooseAFile onFile={(file) => void takeFile(file)} />
        </div>
        <Cannot says={cannot} />
        <p role="status">{isNow && `The map looks as this file says.${isFor(used, map.name) ? "" : ` It was made for "${used.name}", and what this map hasn't got is passed over.`}`}</p>
      </form>
    </details>
  );
}
