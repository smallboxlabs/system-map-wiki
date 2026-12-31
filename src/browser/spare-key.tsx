// Somebody's spare key, for as long as it lies where they are, and the field in which they type it later. The window for one person has it, and so has the page
// with their maps when their own key lies in that browser.

import { type ReactNode, useEffect, useRef, useState } from "react";
import { Does, type No, Part, Typed } from "./asking.tsx";
import { copyWords } from "./clipboard.ts";
import { keyboardTo } from "./sight.ts";

const LAST = 4;

type Shown = { spare: string; more?: ReactNode };
type Lies<Its extends object> = {
  title?: string;
  /** What it is good for, and why it shouldn't stay here. */
  children: ReactNode;
  show: () => Promise<Shown | No>;
  /** They have it elsewhere, and show that with its last letters. */
  written: (last: string) => Promise<Its | No>;
  then: (its: Its) => void;
};

/** As long as it lies here, somebody can look at it. It goes when they show that they have it elsewhere. */
export function TheSpareKey<Its extends object>({ title = "Your spare key", children, show, written, then }: Lies<Its>) {
  const [its, setIts] = useState<Shown | null>(null);
  const [says, setSays] = useState("");
  const place = useRef<HTMLElement>(null);
  useEffect(() => keyboardTo(place.current), [its]); // the button that had it has gone
  return (
    <Part title={title} isOpen>
      <p>{children}</p>
      {its ? (
        <>
          <p className="key">
            <code ref={place} tabIndex={-1}>
              {its.spare}
            </code>
          </p>
          <div className="does">
            <button className="or" onClick={() => void copyWords(its.spare, place.current!).then((is) => setSays(is ? "Copied. Paste it where you keep your passwords." : "It is marked, so you can copy it yourself."))}>
              Copy
            </button>
            <p role="status">{says}</p>
          </div>
          {its.more && <p>{its.more}</p>}
          <Typed label={`When you have it, look there, and type its last ${LAST} letters`} most={LAST} capitals does="I have it" ask={written} then={then} />
        </>
      ) : (
        <Does does="Show it" ask={show} then={setIts} />
      )}
    </Part>
  );
}

/** "label" says which one, when they can have two. */
export const WithTheKey = <Its extends object>({ label = "Your spare key", ...how }: { label?: string; does: string; ask: (spare: string) => Promise<Its | No>; then: (its: Its) => void }) => <Typed label={label} capitals {...how} />;
