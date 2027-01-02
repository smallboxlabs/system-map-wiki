// The button with which somebody gives the map to others. At a link it gives on that link, and says what whoever gets it can do. On a phone the phone's own list of ways to send
// something opens with it. In the wiki on somebody's own computer a window opens for them alone, and there they send the map.

import { type ReactNode, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { inARow, nameIn } from "../core/index.ts";
import { linkInside, SHORT } from "../links/index.ts";
import { useSaid } from "./address.ts";
import { AsISeeIt } from "./AsISeeIt.tsx";
import { Line, Says } from "./asking.tsx";
import { copyWords } from "./clipboard.ts";
import { type Here, useHere } from "./here.ts";
import { isPlain, type Looks, onThisMap, withLooks } from "./looks.ts";
import { ADDRESS, IS_SENT, TO_GIVE } from "./sent.ts";
import { openToShare } from "./server.ts";
import { linkTo } from "./where.ts";

/** What is open on the map now: its address, and what it is called. Nothing, when somebody sees the first page. */
type Open = { at: string; name: string } | null;

export function Share({ open }: { open: Open }) {
  const { canShare } = useHere();
  return IS_SENT ? <GiveItOn open={open} /> : canShare ? <SendIt /> : null;
}

const TheButton = ({ onClick, waits = false }: { onClick: () => void; waits?: boolean }) => (
  <button type="button" className="share" aria-haspopup="dialog" aria-disabled={waits || undefined} title="Give this map to somebody" onClick={onClick}>
    <svg viewBox="0 0 20 20" aria-hidden>
      <path d="M10 12.4V2.9M6.5 6.2L10 2.7l3.5 3.5M6 9H4.3v8.2h11.4V9H14" />
    </svg>
    <span>Share</span>
  </button>
);

/** How somebody sees this map now, for a link that says it. Null: as everybody sees it at first. */
function useSeen(): Looks | null {
  const { map, looks } = useHere();
  const its = onThisMap(map, looks);
  return isPlain(its) ? null : its;
}

/** What opens is a window of their browser, beside this one. Here it says something only when none has opened. */
function SendIt() {
  const seen = useSeen();
  const [waits, setWaits] = useState(false);
  const [cannot, setCannot] = useState("");
  const open = async () => {
    if (waits) return;
    setWaits(true);
    const its = await openToShare(withLooks("", seen));
    setWaits(false);
    if ("cannot" in its) setCannot(its.cannot);
  };
  return (
    <>
      <TheButton onClick={() => void open()} waits={waits} />
      {cannot && (
        <InAWindow onClosed={() => setCannot("")}>
          {(close) => (
            <>
              <h2 id="give" tabIndex={-1}>
                No window has opened
              </h2>
              <Says says={cannot} />
              <Close close={close} />
            </>
          )}
        </InAWindow>
      )}
    </>
  );
}

/** Somebody has a phone in their hand, and it has a list of its own for that. */
const hasItsOwnList = () => matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ url: TO_GIVE });

/** The link to a place on this map. It can say how whoever opens it sees the map. */
const linkAt = (address: string, seen: Looks | null) => withLooks(linkTo(TO_GIVE, address), seen);

function GiveItOn({ open }: { open: Open }) {
  const { map, link } = useHere();
  const seen = useSeen();
  const goesOn = useSaid() !== null; // the link that has opened this map says how it looks. So the one that they give on says it, too
  const [went, setWent] = useState<"copied" | "marked" | "nothing" | null>(null);
  const [sends, setSends] = useState(false);
  const share = async () => {
    if (!TO_GIVE || hasEnded(link)) return setWent("nothing");
    const url = linkAt("/", goesOn ? seen : null);
    const [canSend, asksFirst] = [hasItsOwnList() === true, seen !== null && !goesOn];
    setSends(canSend && asksFirst);
    if (canSend && !asksFirst) {
      const why = await navigator.share({ title: map.name, url }).then(() => "", (e: DOMException) => e.name);
      if (!why || why === "AbortError") return; // it is on its way, or they have closed that list again
    }
    setWent((await copyWords(url)) ? "copied" : "marked");
  };
  return (
    <>
      <TheButton onClick={() => void share()} />
      {went && (
        <InAWindow onClosed={() => setWent(null)}>
          {(close) => (went === "nothing" ? <NoLink close={close} /> : <TheLink isCopied={went === "copied"} open={open} seen={seen} saysIt={goesOn} sends={sends} close={close} />)}
        </InAWindow>
      )}
    </>
  );
}

type ItsLink = ReturnType<typeof useHere>["link"];
/** What opened this page opens nothing any more. Whoever stands on the list has the link besides, and only their window is over. */
const hasEnded = (link: ItsLink): boolean => link?.is === "shut" && !link.isOnTheList;

/** Escape closes it, and nothing under it. */
function InAWindow({ onClosed, children }: { onClosed: () => void; children: (close: () => void) => ReactNode }) {
  const its = useRef<HTMLDialogElement>(null);
  useEffect(() => its.current?.showModal(), []); // the keyboard goes to the title by itself
  return (
    <dialog ref={its} className="for-ai give" aria-labelledby="give" closedby="any" onClose={onClosed} onKeyDown={(e) => e.key === "Escape" && e.stopPropagation()}>
      {children(() => its.current?.close())}
    </dialog>
  );
}

/** In some boxes lies a link to another map, and whoever can open this one looks inside there, too. And when this one asks for the login of a company, it asks everybody. */
function whatElse({ map, inside, login }: Here): string {
  const open = map.parts.filter(({ page, itsMap }) => itsMap && linkInside(inside, { box: page, at: itsMap.at }, window.location.origin));
  const theyLook = open.length > 0 && ` They can also look inside ${inARow(open.map(({ title }) => `"${nameIn(title)}"`))}, because a link lies there.`;
  return [theyLook, login && ` Before the map opens, they have to sign in at ${login}.`].filter(Boolean).join("");
}

const MARKED = "This browser doesn't let a page copy anything. The link is marked, so you can copy it yourself.";

/** "saysIt": the link says already how they see the map. "sends": their phone has a list of its own for sending it. */
function TheLink({ isCopied, open, seen, saysIt, sends, close }: { isCopied: boolean; open: Open; seen: Looks | null; saysIt: boolean; sends: boolean; close: () => void }) {
  const here = useHere();
  const { map, link, toTry } = here;
  const [shown, setShown] = useState({ at: "/", saysIt });
  const [says, setSays] = useState({ where: "", what: "" });
  const its = useRef<HTMLElement>(null);
  const theLink = ({ at, saysIt }: typeof shown) => linkAt(at, saysIt ? seen : null);
  useEffect(() => {
    if (!isCopied) getSelection()?.selectAllChildren(its.current!);
  }, []);
  /** Another one stands there now, so that one is copied. */
  const change = async (now: Partial<typeof shown>, where: string, what: string) => {
    const next = { ...shown, ...now };
    flushSync(() => setShown(next)); // it is copied from there, when the browser gives a page no clipboard
    setSays({ where, what: (await copyWords(theLink(next), its.current!)) ? what : MARKED });
  };
  const status = (where: string) => <p role="status">{says.where === where && says.what}</p>;
  const canAsk = link !== null && !link.isOnTheList; // whoever has opened it from their own list gives on the usual link to read
  return (
    <>
      <h2 id="give" tabIndex={-1}>
        {isCopied ? "The link is copied" : "The link to this map"}
      </h2>
      <p>
        {!isCopied && `${MARKED} `}
        Whoever has it can read the whole map{canAsk ? ", and ask and answer there, also when somebody passes it on." : toTry ? ", and try to ask and answer there. That stays on their own page." : ", also when somebody passes it on."}
        {whatElse(here)}
      </p>
      <code ref={its} className="link">
        {theLink(shown)}
      </code>
      {seen && (
        <div className="does">
          <AsISeeIt looks={seen} isOn={shown.saysIt} onChange={(now) => void change({ saysIt: now }, "looks", now ? "Copied, with that." : "Copied, without that.")} />
          {status("looks")}
        </div>
      )}
      {link?.isTheirs && (
        <p className="hint">
          For a link with which they can also ask, press Share in the wiki on your own computer, or type this there: <Line says={`links ${ADDRESS.slice(0, SHORT)} --to-ask`} />
        </p>
      )}
      {open && (
        <div className="does">
          <button type="button" className="or" onClick={() => void change({ at: open.at }, "place", "Copied. It opens the map exactly there.")}>
            Copy the link to "{open.name}"
          </button>
          {status("place")}
        </div>
      )}
      <Close close={close}>
        {sends && (
          <button type="button" onClick={() => void navigator.share({ title: map.name, url: theLink(shown) }).catch(() => {})}>
            Send it
          </button>
        )}
      </Close>
    </>
  );
}

function NoLink({ close }: { close: () => void }) {
  const { link } = useHere();
  const isOver = hasEnded(link);
  return (
    <>
      <h2 id="give" tabIndex={-1}>
        {isOver ? "This link has ended" : "This window knows no link"}
      </h2>
      {isOver ? (
        <p>It opens nothing any more, so nothing was copied. Whoever has sent the map can give you a new one.</p>
      ) : (
        <p>
          You have opened this map from your own list, and not with a link. {link?.isTheirs ? <>To see its links, type this on your computer: <Line says={`links ${ADDRESS.slice(0, SHORT)}`} /></> : "Whoever keeps the map can give you one."}
        </p>
      )}
      <Close close={close} />
    </>
  );
}

const Close = ({ close, children }: { close: () => void; children?: ReactNode }) => (
  <div className="end">
    {children}
    <button type="button" className="or" onClick={close}>
      Close
    </button>
  </div>
);
