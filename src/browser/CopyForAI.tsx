// The window in which somebody takes a picture of the map along: to an AI of theirs, or as a PDF. They see what they copy, before they copy it.

import { useEffect, useMemo, useRef, useState } from "react";
import { dayInWords, explanationOf, type Level } from "../core/index.ts";
import { hrefOf } from "./address.ts";
import { copyPicture, copyWords, savePicture, takesPictures } from "./clipboard.ts";
import { useDrawn } from "./drawn.ts";
import { ForPaper } from "./ForPaper.tsx";
import { todayInWords, useHere } from "./here.ts";
import { looksInWords, standsOut } from "./looks.ts";
import { painted } from "./paint.ts";
import { Picture } from "./Picture.tsx";
import { keyboardTo } from "./sight.ts";
import { AS_TEXT } from "./where.ts";
import { saveWholeMap } from "./whole-map.ts";

export function CopyForAI({ level, onClosed }: { level: Level; onClosed: () => void }) {
  const { sent } = useHere();
  const [day] = useState(() => (sent ? dayInWords(sent) : todayInWords()));
  const [side, setSide] = useState<"copy" | "paper" | "back">("copy");
  const its = useRef<HTMLDialogElement>(null);
  const isPrinting = useRef(false);
  useEffect(() => its.current?.showModal(), []); // the keyboard goes to the title by itself

  /** As long as this window is open, everything around it is locked, and a PDF has no headings then. So it is closed while the browser prints. */
  const print = () => {
    isPrinting.current = true;
    its.current?.close();
    window.print();
    its.current?.showModal();
    isPrinting.current = false;
  };
  const onClose = () => !isPrinting.current && !its.current?.open && onClosed(); // it hears of it a moment later, and is open again by then

  return (
    // Escape closes this window, and nothing under it
    <dialog ref={its} className="for-ai" aria-labelledby="for-ai" closedby="any" onClose={onClose} onKeyDown={(e) => e.key === "Escape" && e.stopPropagation()}>
      {side === "paper" ? (
        <ForPaper part={level.part} day={day} print={print} onBack={() => setSide("back")} />
      ) : (
        <ToCopy level={level} day={day} isBack={side === "back"} onPaper={() => setSide("paper")} close={() => its.current?.close()} />
      )}
    </dialog>
  );
}

const COPIED = "Copied. Paste it into a chat.";

function ToCopy({ level, day, isBack, onPaper, close }: { level: Level; day: string; isBack: boolean; onPaper: () => void; close: () => void }) {
  const here = useHere();
  const { map, questions, open, sent, number, link, file, isWhole, looks: chosen } = here;
  const meet = useDrawn(level).junctions.length > 0;
  const looks = useMemo(() => looksInWords(map, chosen, { meet, open, isPale: standsOut(map, level, chosen, open) !== null }), [map, level, chosen, open, meet]);
  const [isSent, isFile, canOthersAsk] = [sent !== "" && !link?.isTheirs, file !== null, link?.is === "open"];
  const words = useMemo(() => explanationOf(map, questions, { part: level.part, open, day, version: number, isSent, isFile, canOthersAsk, isWhole, looks }), [map, questions, level, open, day, number, isSent, isFile, canOthersAsk, isWhole, looks]);
  const [explanation, picture, toPaper] = [useRef<HTMLPreElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLButtonElement>(null)];
  const [canCopy, setCanCopy] = useState(takesPictures);
  const [says, setSays] = useState({ words: "", picture: "" }); // only the last one is on the clipboard, so only that one says so
  const [saved, setSaved] = useState("");
  useEffect(() => {
    if (isBack) keyboardTo(toPaper.current);
  }, []);

  const takeWords = async () => {
    const isCopied = await copyWords(words, explanation.current!);
    setSays({ words: isCopied ? COPIED : "This browser doesn't let a page copy anything. The words are marked, so you can copy them yourself.", picture: "" });
  };
  const takePicture = async () => {
    const dots = document.fonts.ready.then(() => painted(picture.current!.querySelector("svg")!)); // in other letters than ours, words run over the boxes
    if (canCopy) {
      const isCopied = await copyPicture(dots);
      setCanCopy(isCopied);
      return setSays({ words: "", picture: isCopied ? COPIED : "This browser doesn't let a page copy a picture. You can save it." });
    }
    const file = `${level.part}.png`;
    savePicture(await dots, file);
    setSays({ words: "", picture: `Saved as ${file}. Put it into a chat.` });
  };

  const saveAll = async () => {
    const its = await saveWholeMap(here);
    if (!its) here.onTaken();
    setSaved(its ? its.cannot : "Saved. An AI can read the file as it is.");
  };

  return (
    <>
      <h2 id="for-ai" tabIndex={-1}>
        Take this picture to your AI
      </h2>
      <p>Copy one or both, and paste them into a chat. Copying sends nothing to anybody. Pasting does.</p>
      <div className="both">
        <div>
          <pre ref={explanation} role="region" aria-label="The explanation" tabIndex={0}>
            {words}
          </pre>
          <div className="does">
            <button type="button" className="or" onClick={() => void takeWords()}>
              Copy the explanation
            </button>
            <p role="status">{says.words}</p>
          </div>
        </div>
        <div>
          <div ref={picture} className="picture" inert>
            <Picture level={level} says={looks} />
          </div>
          <div className="does">
            <button type="button" className="or" onClick={() => void takePicture()}>
              {canCopy ? "Copy the picture" : "Save the picture"}
            </button>
            <p role="status">{says.picture}</p>
          </div>
        </div>
      </div>
      <div className="end">
        <button type="button" className="or" onClick={() => void saveAll()}>
          Save the whole map
        </button>
        <a href={hrefOf(`/${AS_TEXT}`)}>See it as text</a>
        <button ref={toPaper} type="button" className="or" onClick={onPaper}>
          Make a PDF
        </button>
        <p role="status" className={saved ? "" : "hint"}>
          {saved}
        </p>
        <button type="button" className="or" onClick={close}>
          Close
        </button>
      </div>
    </>
  );
}
