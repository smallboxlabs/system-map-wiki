// What somebody chooses before their browser makes a PDF: the picture they are in, and the ones inside it. It stands in the window of Copy AI.

import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { inOneRow, type Pictures, picturesFrom } from "../core/index.ts";
import { some, useHere } from "./here.ts";
import { Paper, whatItIs } from "./Paper.tsx";
import { keyboardTo } from "./sight.ts";

export function ForPaper({ part, day, print, onBack }: { part: string; day: string; print: () => void; onBack: () => void }) {
  const { map } = useHere();
  const tree = useMemo(() => picturesFrom(map, part), [map, part]);
  const [out, setOut] = useState<readonly string[]>([]); // what somebody has left out. So a picture that has just come is in it
  const [printed, setPrinted] = useState(0); // how often. The paper stays there afterwards, because a phone prints it only when we have gone on
  const [title, button] = [useRef<HTMLHeadingElement>(null), useRef<HTMLButtonElement>(null)];
  useEffect(() => keyboardTo(title.current), []);

  const all = inOneRow(tree);
  const chosen = all.map((p) => p.name).filter((name) => !out.includes(name));
  /** Whatever stands inside of a picture goes and comes with it. */
  const tick = (its: Pictures, now: boolean) => {
    const names = inOneRow(its).map((p) => p.name);
    setOut([...out.filter((name) => !names.includes(name)), ...(now ? [] : names)]);
  };
  const save = async () => {
    if (!chosen.length) return;
    flushSync(() => setPrinted(printed + 1));
    document.body.getBoundingClientRect(); // so the browser knows which letters the paper needs
    if (document.fonts.status === "loading") await document.fonts.ready;
    print();
    keyboardTo(button.current);
  };

  const line = (its: Pictures) => (
    <li key={its.part.name}>
      <label>
        <input type="checkbox" checked={!out.includes(its.part.name)} onChange={(e) => tick(its, e.target.checked)} />
        <span>
          <b>{its.part.title}</b> <span className="says">{whatItIs(its.part, all)}</span>
        </span>
      </label>
      {its.further.length > 0 && <ul>{its.further.map(line)}</ul>}
    </li>
  );
  return (
    <>
      <h2 id="for-ai" ref={title} tabIndex={-1}>
        What should be in the PDF?
      </h2>
      <p>{all.length > 1 ? "Each picture comes with its words. Leave out what you don't need. The others can still name it." : "This picture comes with its words. There is no other one inside it."}</p>
      <ul className="tree">{line(tree)}</ul>
      <div className="end">
        <p>
          <span role="status">{`${chosen.length} of ${some(all.length, "picture")}.`}</span> Next, your browser's print window opens. Choose "Save as PDF" there.
          {navigator.userAgent.includes("Windows") && ' With "Microsoft Print to PDF" nobody can search the file or follow its links.'}
        </p>
        <button ref={button} type="button" className="do" aria-disabled={!chosen.length} onClick={() => void save()}>
          Save the PDF
        </button>
        <button type="button" className="or" onClick={onBack}>
          Back
        </button>
      </div>
      {printed > 0 && chosen.length > 0 && <Paper pictures={chosen} day={day} />}
    </>
  );
}
