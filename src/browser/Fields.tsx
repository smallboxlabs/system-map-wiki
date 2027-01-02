// What the forms on a page are made of. What somebody types is kept by the app and not in here, so it isn't lost when a form goes.

import { type FormEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import type { Question } from "../core/index.ts";
import { useHere } from "./here.ts";
import type { Sent, Words } from "./server.ts";
import { TheTeams } from "./TheTeams.tsx";

export type Typed = {
  /** What stands in a field now. The field to ask has the name of the page, and the one to answer the name of the question. */
  words: (field: string) => string;
  onWords: (field: string, words: string) => void;
  /** Are its words on their way right now? Then nobody can change them. Whoever goes elsewhere meanwhile, and comes back, finds it the same. */
  isSending: (field: string) => boolean;
  onSending: (field: string, now: boolean) => void;
  /** The name is the same one in every form. */
  who: string;
  onWho: (who: string) => void;
};

type OneField = {
  field: string;
  label: string;
  placeholder: string;
  /** Where every line counts: the label stands in the field, until somebody comes to it. */
  isShort?: boolean;
  /** What stands before the name, and what the button says. */
  by: string;
  does: string;
  typed: Typed;
  send: (said: Words) => Promise<Sent>;
  onSaved: (question: Question) => Promise<void>;
  className: string;
};

const isSendingKey = (e: KeyboardEvent) => e.key === "Enter" && (e.ctrlKey || e.metaKey);

/** One field, and a name when no login gives it. It is one line until somebody comes to it. What they type is never lost: when it can't be saved, it stays. */
export function Field({ field, label, placeholder, isShort = false, by, does, typed, send, onSaved, className }: OneField) {
  const { you } = useHere();
  const [words, isSending] = [typed.words(field), typed.isSending(field)];
  const [isOpen, setIsOpen] = useState(words !== "");
  const [cannot, setCannot] = useState("");
  const [form, wordsAt, whoAt] = [useRef<HTMLFormElement>(null), useRef<HTMLTextAreaElement>(null), useRef<HTMLInputElement>(null)];
  const id = useId(); // there can be several of these on one page
  const asksItself = isShort && !isOpen;

  /** It stays open, so nothing moves away from somebody who clicks elsewhere. */
  const open = () => setIsOpen(true);
  /** It grows with every line that somebody types, and its button stays in sight. */
  useEffect(() => {
    if (isOpen && form.current?.contains(document.activeElement)) form.current.scrollIntoView({ block: "nearest" });
  }, [isOpen, words]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSending) return;
    if (!words.trim()) return wordsAt.current?.focus();
    typed.onSending(field, true);
    try {
      const sent = await send(you ? { words } : { who: typed.who, words });
      setCannot("cannot" in sent ? sent.cannot : "");
      if ("cannot" in sent) return typed.who.trim() ? undefined : whoAt.current?.focus();
      await onSaved(sent.question);
      setIsOpen(false);
    } finally {
      typed.onSending(field, false); // and not before the page knows that it is saved, because then the field is empty again
    }
  };

  return (
    <form ref={form} className={className} onSubmit={(e) => void submit(e)} onFocus={open}>
      <label htmlFor={`${id}words`} className={asksItself ? "unseen" : undefined}>
        {label}
      </label>
      <textarea
        ref={wordsAt}
        id={`${id}words`}
        rows={isOpen ? 3 : 1}
        value={words}
        readOnly={isSending}
        placeholder={asksItself ? label : placeholder}
        onChange={(e) => typed.onWords(field, e.target.value)}
        onKeyDown={(e) => {
          if (!isSendingKey(e)) return;
          e.preventDefault();
          e.currentTarget.form?.requestSubmit();
        }}
      />
      {isOpen && (
        <>
          {you ? (
            <p>
              {by} <b>{you}</b>
            </p>
          ) : (
            <p className="who">
              <label htmlFor={`${id}who`}>{by}</label>
              <input ref={whoAt} id={`${id}who`} value={typed.who} readOnly={isSending} autoComplete="name" onChange={(e) => typed.onWho(e.target.value)} />
            </p>
          )}
          <p className="quiet">
            <HowFarItGoes />
          </p>
          <button type="submit" className="do" aria-disabled={isSending}>
            {isSending ? "Saving" : does}
          </button>
        </>
      )}
      <Cannot says={cannot} />
    </form>
  );
}

function HowFarItGoes() {
  const { map, shared, toTry, link, file, you, open } = useHere();
  if (file) return "Nobody else sees it. It goes along when you copy the map for your AI, or save it.";
  if (toTry) return "This map is here to try. Nobody else sees what you write, and it is gone when you load this page again.";
  if (link) return `Everybody who can ask here can read it.${you ? "" : " Nobody checks the name."}`;
  if (shared) return "Everybody who can open this wiki can see it.";
  return <>It stays on this computer.{map.wiki && <> To reach your team, write it in <TheTeams at={open} />.</>}</>;
}

/** A button, because what a browser has for that looks different in each of them. */
export function ChooseAFile({ onFile }: { onFile: (its: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className="or" onClick={() => input.current?.click()}>
        Choose a file
      </button>
      <input
        ref={input}
        type="file"
        hidden
        aria-label="The file"
        onChange={({ target }) => {
          const [its] = target.files ?? [];
          if (its) onFile(its);
          target.value = ""; // so the same file can be chosen once more, when somebody has mended it
        }}
      />
    </>
  );
}

export const Cannot = ({ says }: { says: string }) =>
  says && (
    <p role="alert" className="cannot">
      {says}
    </p>
  );
