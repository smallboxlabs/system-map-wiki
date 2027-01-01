// The place where somebody opens a map that stands in a file, or that an AI has just written in a chat. And where they read what to say to an AI, when they have no map yet.

import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react";
import { fromOneFile, HOW_TO_MAKE_ONE, nameIn, NO_FILE, read } from "../core/index.ts";
import { TOO_LARGE } from "../links/index.ts";
import { toTheMap, useIsOnTheMap } from "./address.ts";
import { Shown } from "./App.tsx";
import { copyWords } from "./clipboard.ts";
import { Cannot } from "./Fields.tsx";
import { keepOpen, readFile, useFile, waitsToGoAlong, whatIsOpen } from "./from-a-file.ts";
import type { Opened } from "./remembered.ts";
import { keyboardTo } from "./sight.ts";

export function Open() {
  const isOnTheMap = useIsOnTheMap();
  const its = whatIsOpen();
  const opens = (text: string) => {
    keepOpen({ text });
    toTheMap();
  };
  return isOnTheMap && its ? <ItsMap its={its} /> : <Place before={its} opens={opens} />;
}

function ItsMap({ its }: { its: Opened }) {
  const now = useFile(its);
  const isThere = now.all !== null;
  useEffect(() => {
    if (isThere) keyboardTo(document.querySelector<HTMLElement>("#title")); // the field in which somebody was is gone
  }, [isThere]);
  return <Shown {...now} />;
}

const IN_A_CHAT = "In a chat, copy it with the button at its block, and not with the mouse. When there is no block, ask your AI to write the whole file in one.";
const MOST_BYTES = 60_000_000; // no map is that large, and somebody can choose a film
const SAY = `Read ${HOW_TO_MAKE_ONE} and make me a map the way it says, of `;

/** The name of the map in a text that was open here. */
function nameOf({ text }: Opened): string {
  const its = fromOneFile(text);
  return "cannot" in its ? "" : nameIn(read({ "map.json": its.map["map.json"] ?? "" }).map.name);
}

function Place({ before, opens }: { before: Opened | null; opens: (text: string) => void }) {
  const [text, setText] = useState("");
  const [cannot, setCannot] = useState("");
  const [field, file] = [useRef<HTMLTextAreaElement>(null), useRef<HTMLInputElement>(null)];

  /** It opens at once. When it is no map, the reason stands under the field. */
  const take = (its: string, isFile = false): boolean => {
    const map = readFile(its);
    if (!("cannot" in map)) return opens(its), true;
    setCannot(!its.trim() ? "There is nothing in it." : map.cannot === NO_FILE && !isFile ? `${NO_FILE} ${IN_A_CHAT}` : map.cannot);
    return false;
  };
  const takeFile = async (its: File) => {
    if (its.size > MOST_BYTES) return setCannot(TOO_LARGE);
    const words = await its.text().catch(() => null); // it can be a folder
    if (words === null) setCannot("This can't be read here.");
    else take(words, true);
  };

  useEffect(() => {
    document.title = "Open a map · System Map Wiki";
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname); // somebody has the address of a page on a map that isn't open here
    /** Wherever the keyboard is: in the field, or beside it. */
    const pastes = (e: ClipboardEvent) => {
      const [its] = e.clipboardData?.files ?? [];
      if (its) return e.preventDefault(), void takeFile(its);
      if (take(e.clipboardData?.getData("text") ?? "")) e.preventDefault();
    };
    const drags = (e: DragEvent) => e.preventDefault(); // otherwise the browser opens the file itself, and this page is gone
    const drops = (e: DragEvent) => {
      const [its] = e.dataTransfer?.files ?? [];
      if (its) return e.preventDefault(), void takeFile(its);
      if (take(e.dataTransfer?.getData("text") ?? "")) e.preventDefault();
    };
    document.addEventListener("paste", pastes);
    document.addEventListener("dragover", drags);
    document.addEventListener("drop", drops);
    return () => {
      document.removeEventListener("paste", pastes);
      document.removeEventListener("dragover", drags);
      document.removeEventListener("drop", drops);
    };
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !take(text)) field.current?.focus();
  };
  const types = ({ target, nativeEvent }: ChangeEvent<HTMLTextAreaElement>) => {
    setText(target.value);
    if (!(nativeEvent as InputEvent).inputType?.startsWith("insertFrom")) setCannot(""); // what somebody has just pasted or dropped there was no map, and that has to stay
  };
  return (
    <main className="alone">
      {before && (
        <p className="back">
          <button type="button" onClick={toTheMap}>
            <span aria-hidden>←</span> Back to {nameOf(before) || "the last one"}
          </button>
        </p>
      )}
      {before && waitsToGoAlong() && <p className="note">What you have asked there stands nowhere else, and it is gone when you open another map. Go back and copy the map for your AI first, or save it.</p>}
      <h1>Open a map</h1>
      <p>A whole map fits into one file of text. An AI can write one for you in a chat, and people can send you one.</p>
      <form onSubmit={submit}>
        <label htmlFor="the-file">Paste all of it here, and it opens</label>
        {/* a browser can send what somebody types to its maker, to look for mistakes in it */}
        <textarea ref={field} id="the-file" rows={5} value={text} autoFocus autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} onChange={types} />
        <div className="two">
          <button type="submit" className="do">
            Open it
          </button>
          <button type="button" className="or" onClick={() => file.current?.click()}>
            Choose a file
          </button>
        </div>
        <input
          ref={file}
          type="file"
          hidden
          aria-label="The file"
          onChange={({ target }) => {
            const [its] = target.files ?? [];
            if (its) void takeFile(its);
            target.value = ""; // so the same file can be chosen once more, when somebody has mended it
          }}
        />
        <Cannot says={cannot} />
      </form>
      <p className="quiet">Nothing of it is sent. It stays in this window, and when you close that, it is gone.</p>
      <LetOneBeMade />
    </main>
  );
}

const COPIED = "Copied. Paste it into the chat, and say what the map should be about.";
const CANNOT_COPY = "This browser doesn't let a page copy anything. Mark the words yourself.";

/** What to say to an AI. Some can read a web page, and others only what somebody pastes. Both end in the middle of a sentence, so people only have to go on. */
function LetOneBeMade() {
  const [how, setHow] = useState("");
  const [says, setSays] = useState("");
  const line = useRef<HTMLElement>(null);
  useEffect(() => {
    // it is there before somebody clicks. Safari lets a page copy only what it has in that moment
    void fetch("/make.txt").then(async (answer) => answer.ok && setHow(await answer.text())).catch(() => {});
  }, []);
  const copies = async (words: string) => setSays((await copyWords(words, line.current!)) ? COPIED : CANNOT_COPY);
  return (
    <section>
      <h2>You have no map yet?</h2>
      <p>Say this to an AI in a chat, and go on with what the map should be about:</p>
      <p className="key say">
        <code ref={line}>{SAY}</code>…
      </p>
      <div className="two">
        <button type="button" className="or" onClick={() => void copies(SAY)}>
          Copy this
        </button>
        {how && (
          <button type="button" className="or" onClick={() => void copies(`${how}\n\nNow make me a map the way it says, of `)}>
            Copy the whole instructions
          </button>
        )}
      </div>
      <p role="status">{says}</p>
      {how && <p className="quiet">The whole instructions are for an AI that can't open web pages.</p>}
    </section>
  );
}
