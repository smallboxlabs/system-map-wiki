// The way back for a map that came in a file: to the AI that has written it, or into a file again. The AI can't see how its map looks, and hears nothing of what people ask here.

import { useState } from "react";
import { toAnotherFile } from "./address.ts";
import { copyWords } from "./clipboard.ts";
import { OPENS_A_FILE } from "./from-a-file.ts";
import { useHere } from "./here.ts";
import { WayBack } from "./Inside.tsx";
import { forItsWriter, saveWholeMap } from "./whole-map.ts";

const COPIED = "Copied. Paste it into the chat.";
const CANNOT_COPY = "This browser doesn't let a page copy anything. Save the map as a file, and give that to your AI.";

/** "isShort": only for the AI, where somebody has just asked something, or reads what is wrong. */
export function TakeItAlong({ isShort = false }: { isShort?: boolean }) {
  const here = useHere();
  const [says, setSays] = useState("");
  const copies = async () => {
    const isCopied = await copyWords(forItsWriter(here));
    if (isCopied) here.onTaken();
    setSays(isCopied ? COPIED : CANNOT_COPY);
  };
  const saves = async () => {
    await saveWholeMap(here);
    here.onTaken();
    setSays("Saved.");
  };
  return (
    <div className="along">
      <button type="button" className="or" onClick={() => void copies()}>
        Copy the map for your AI
      </button>
      {!isShort && (
        <button type="button" className="or" onClick={() => void saves()}>
          Save it as a file
        </button>
      )}
      <p role="status">{says}</p>
    </div>
  );
}

/** On the first page of such a map. */
export function ChangeIt() {
  const { file } = useHere();
  const [wrong, look] = [file!.wrong.length, file!.look.length];
  return (
    <>
      <h3>Change it with your AI</h3>
      <p>Ask at the arrow or the box that isn't clear. Then copy the map, and what you have asked goes along. Paste it into the chat, and open here what comes back.</p>
      {wrong === 0 && look > 0 && <p>{look === 1 ? "One thing" : `${look} things`} on this map can be better, and your AI can't see that. The copy says what.</p>}
      <TakeItAlong />
    </>
  );
}

/** What stands above the names of the pictures: the way back to where somebody has come from. */
export const Back = () =>
  OPENS_A_FILE ? (
    <p className="back">
      <button type="button" onClick={toAnotherFile}>
        <span aria-hidden>←</span> Open another map
      </button>
    </p>
  ) : (
    <WayBack />
  );
