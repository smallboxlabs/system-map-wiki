// A button, or a field with a button, for what has to be asked somewhere else before it is done. The pages for one person are made of them: the windows that the
// app opens for them alone, and the one with all of their maps.

import { type FormEvent, type ReactNode, useId, useRef, useState } from "react";
import { Cannot } from "./Fields.tsx";

export type No = { cannot: string };
type Asking<Its extends object> = { does: string; ask: (typed: string) => Promise<Its | No>; then: (its: Its) => void };

/** A line for a terminal. */
export const Line = ({ says }: { says: string }) => <code className="line">npx system-map-wiki {says}</code>;

/** What the app says, as it stands in a terminal too: each line by itself, and what somebody can type there stands out in it. */
export const Says = ({ says }: { says: string }) =>
  says.split("\n").filter((line) => line.trim()).map((line, nth) => {
    const at = line.indexOf("npx system-map-wiki");
    return <p key={nth}>{at < 0 ? line : <>{line.slice(0, at)}<code className="says">{line.slice(at)}</code></>}</p>;
  });

/** One thing that somebody can do here. It is one line until they open it. */
export const Part = ({ title, isOpen = false, children }: { title: string; isOpen?: boolean; children: ReactNode }) => (
  <details open={isOpen}>
    <summary>
      <h2>{title}</h2>
    </summary>
    {children}
  </details>
);

/** One field, and what is done with it. What somebody has typed stays there until it is right. "digits": it is a number, and a phone shows only those keys. "capitals": it is written with them. */
export function Typed<Its extends object>({ label, most, digits = false, capitals = false, isFirst = false, does, ask, then }: Asking<Its> & { label: string; most?: number; digits?: boolean; capitals?: boolean; /** The keyboard goes there at once. */ isFirst?: boolean }) {
  const [typed, setTyped] = useState("");
  const { isBusy, cannot, go } = useAsking(() => ask(typed), then);
  const [field, id] = [useRef<HTMLInputElement>(null), useId()];
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!typed.trim()) return field.current?.focus();
    void go().then((isRight) => isRight || field.current?.focus());
  };
  return (
    <form onSubmit={submit}>
      <label htmlFor={id}>{label}</label>
      {/* a browser can send what somebody types to its maker, to look for mistakes in it */}
      <input ref={field} id={id} className={most ? "few" : "all"} value={typed} maxLength={most} inputMode={digits ? "numeric" : "text"} autoFocus={isFirst} autoComplete="off" autoCapitalize={capitals ? "characters" : "off"} autoCorrect="off" spellCheck={false} onChange={(e) => setTyped(e.target.value)} />
      <button type="submit" className="do" aria-disabled={isBusy}>
        {isBusy ? "One moment" : does}
      </button>
      <Cannot says={cannot} />
    </form>
  );
}

/** "waits": what it is about is being looked up, and a click before that does nothing. */
export function Does<Its extends object>({ does, says = does, isQuiet = false, waits = false, ask, then }: Omit<Asking<Its>, "ask"> & { /** The same with what it is about, for whoever hears the page. */ says?: string; isQuiet?: boolean; waits?: boolean; ask: () => Promise<Its | No> }) {
  const { isBusy, cannot, go } = useAsking(ask, then);
  return (
    <>
      <button className={isQuiet ? "or" : "do"} aria-label={says === does ? undefined : says} aria-disabled={isBusy || waits} onClick={() => waits || void go()}>
        {isBusy ? "One moment" : does}
      </button>
      <Cannot says={cannot} />
    </>
  );
}

/** One thing after the other: a second click while the first one is still being done does nothing. */
export function useAsking<Its extends object>(ask: () => Promise<Its | No>, then: (its: Its) => void) {
  const [isBusy, setIsBusy] = useState(false);
  const [cannot, setCannot] = useState("");
  const go = async () => {
    if (isBusy) return true;
    setIsBusy(true);
    const its = await ask();
    setIsBusy(false);
    setCannot("cannot" in its ? its.cannot : "");
    if ("cannot" in its) return false;
    then(its);
    return true;
  };
  return { isBusy, cannot, go };
}
