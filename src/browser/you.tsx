// The window for what belongs to somebody, and to no map: the browsers that they have connected, their spare key, and what they do when they have lost a
// computer. It comes from the app on this computer, for one visit. As soon as that is over it shows nothing any more, because a spare key shouldn't stay on a
// screen.

import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/newsreader/wght.css";
import "./style.css";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { codeToScan } from "../links/index.ts";
import { Does, Line, type No, Part, Typed } from "./asking.tsx";
import { copyWords } from "./clipboard.ts";
import { keyboardTo } from "./sight.ts";
import { TheSpareKey, WithTheKey } from "./spare-key.tsx";

/* ---------- what the app says ---------- */

/** "here": the spare key still lies on this computer. "paper": it doesn't. "none": there never was one. "new": this computer has no key. "out": it was locked out. */
type You = { is: "here" | "paper" | "none" | "new" | "out"; day?: string; waits: string[]; browsers?: OneBrowser[] | null; next?: Next; only?: { title: string; says: string; does: string } };
/** Another spare key, because they couldn't find the one from before. It counts from this day on, or since then. "isHere": it still lies on this computer. */
type Next = { from: string; counts: boolean; isHere: boolean };
/** "isLeaving": it is out, but at some map that couldn't be reached. */
type OneBrowser = { id: string; name: string; since: string; isLeaving: boolean };
type Sentence = { says: string; type?: string };
type AtOneMap = { name: string; short: string; is: "moved" | "no way in" | "not yet" | "given up"; says: Sentence[]; people: string[]; knows: number };
/** "says" is about all maps, and what stands at one of them only about that one. "tookOver": until now they had only a browser, and that one is out. */
type HowItWent = { you: You; maps: AtOneMap[]; says: string[]; tookOver?: true };

/** Only the browser that was led here has it. It stands behind the #, so it is in nothing that the browser asks for. */
const ITS_KEY = { Authorization: `Bearer ${location.hash.slice(1)}` };

async function asks<Its extends object>(deed: string, said: object = {}): Promise<Its | No> {
  try {
    const answer = await fetch(`/you/${deed}`, { method: "POST", cache: "no-store", headers: { ...ITS_KEY, "Content-Type": "application/json" }, body: JSON.stringify(said) });
    return (await answer.json()) as Its | No;
  } catch {
    return { cannot: "This window is over." };
  }
}

/** The app sees by this that the page is still open, and the page that the app is still there. */
async function untilItIsOver(): Promise<void> {
  try {
    const { ok, body } = await fetch("/you/here", { cache: "no-store", headers: ITS_KEY });
    const reads = ok ? body!.getReader() : null;
    while (reads && !(await reads.read()).done);
  } catch {
    // the app has gone, and that is what this waits for
  }
}

/* ---------- the window ---------- */

function Alone() {
  const [you, setYou] = useState<You | null>(null);
  const [news, setNews] = useState<{ nth: number; says: ReactNode }>({ nth: 0, says: null }); // what has just happened. It stands on top, and the keyboard goes there
  const [isDone, setIsDone] = useState(false);
  const [isOver, setIsOver] = useState(false);
  const status = useRef<HTMLDivElement>(null);
  useEffect(() => {
    void asks<You>("look").then((its) => ("cannot" in its ? setIsOver(true) : setYou(its)));
    void untilItIsOver().then(() => setIsOver(true));
  }, []);
  useEffect(() => {
    if (news.says) keyboardTo(status.current);
  }, [news]);

  const now = (its: You, says: ReactNode) => {
    setYou(its);
    setNews(({ nth }) => ({ nth: nth + 1, says }));
  };
  const went = (its: HowItWent, done: string) => now(its.you, <Went its={its} done={done} />);

  if (isDone) return <Over title={you?.only?.title}>That is done. You can close this window, and go back to where you were.</Over>;
  if (isOver) return <Over>This window is over, and shows nothing any more. To open it again, type this on your computer: <Line says="me" /></Over>;
  if (!you) return null;
  if (you.only)
    return (
      <>
        <h1>{you.only.title}</h1>
        <p>{you.only.says}</p>
        <WithTheKey does={you.only.does} ask={(spare) => asks("only", { spare })} then={() => setIsDone(true)} />
      </>
    );
  return (
    <>
      <h1>Your key, and your computers</h1>
      <p className="quiet">This window is for you alone. What stands here goes into no terminal, where an AI that helps you would read it.</p>
      <div role="status" ref={status} tabIndex={-1}>
        {news.says}
      </div>
      {you.waits.length > 0 && <Waits you={you} went={(its) => went(its, LOCKED)} />}
      <Parts key={news.nth} you={you} now={now} went={went} />
    </>
  );
}

const LOCKED = "Every other computer is locked out, also the one that you have lost.";

const IsIn = ({ its }: { its: HowItWent }) => (
  <>
    <p>This computer is in. To see your maps, type this in a terminal: <Line says="links" /></p>
    {its.tookOver && (
      <>
        <Went its={its} done="The browser in which you had your maps until now is out. When you want them there, too, connect it here." />
      </>
    )}
  </>
);

/** What somebody can do here. After each thing that they have done, all of it stands there as at the beginning, and nothing that they have typed. */
function Parts({ you, now, went }: { you: You; now: (its: You, says: ReactNode) => void; went: (its: HowItWent, done: string) => void }) {
  return (
    <>
      {(you.is === "new" || you.is === "out") && (
        <Part title={you.is === "new" ? "Let this computer in" : "Let this computer in again"} isOpen>
          {you.is === "new" ? (
            <p>This computer has no key yet. Your spare key brings everything here that you have sent from another one, and every map at which others have let you in. If there is nothing like that, you need nothing here: the first map that you send makes your key.</p>
          ) : (
            <p>This computer was locked out on {you.day}, with your spare key, and gets in nowhere any more. When it is yours, and you have it back, your spare key lets it in again. If you have got a new one since, take that one.</p>
          )}
          <WithTheKey does="Let it in" ask={(spare) => asks<HowItWent>("let-in", { spare })} then={(its) => now(its.you, <IsIn its={its} />)} />
        </Part>
      )}
      {you.browsers !== undefined && <Browsers all={you.browsers} now={now} />}
      {you.is === "here" && <OnThisComputer then={(its) => now(its, WRITTEN)} />}
      {you.next && <Another next={you.next} now={now} went={went} />}
      {you.is === "paper" && (
        <Part title="Somebody has seen my spare key">
          <p>Then make another one. All of your maps get a new key, and nobody gets in any more with what they have seen. Links that you have given to others stay as they are.</p>
          <p>Your other computers go out with it, and each comes in again with the new one. A phone is connected here once more.</p>
          <WithTheKey does="Make another one" ask={(spare) => asks<HowItWent>("another", { spare })} then={(its) => went(its, "Nobody gets in any more with what they have seen.")} />
        </Part>
      )}
      {you.is === "none" ? (
        <Part title="Your spare key" isOpen>
          <p>You have none yet, because your key is older than that. With one you lock out a computer that you have lost, and you get in again when you have none left.</p>
          <p>When you make one, all of your maps get a new key. Every other computer of yours goes out by that, also one that you have lost. Each comes in again with the spare key.</p>
          <Does does="Make a spare key" ask={() => asks<HowItWent>("make")} then={(its) => went(its, "You have a spare key now. Write it down next.")} />
        </Part>
      ) : (
        <Part title="I have lost a computer">
          <p>All of your maps get a new key, and the lost computer gets in nowhere any more. Links that you have given to others stay as they are.</p>
          <p>Your other computers go out with it, because nobody can tell them apart from the lost one. Each comes in again with your spare key.</p>
          {you.is === "here" && <p>That one can lie on the lost computer, too. So you get a new one, and write it down afterwards.</p>}
          {you.next && !you.next.counts && <p>It has to be the one from before. The new spare key goes by that, too.</p>}
          {you.is === "here" ? (
            <Does does="Lock all others out" ask={() => asks<HowItWent>("lock-out")} then={(its) => went(its, LOCKED)} />
          ) : (
            <WithTheKey does="Lock all others out" ask={(spare) => asks<HowItWent>("lock-out", { spare })} then={(its) => went(its, LOCKED)} />
          )}
        </Part>
      )}
      {you.is === "paper" && !you.next && (
        <Part title="I can't find my spare key">
          <p>Then make another one. It counts in thirty days. Whoever has found a computer of yours could ask for one, too, and so you have time to see that.</p>
          <p>Until then everything goes on as it is, and only the one from before locks out a computer. When you find it again, the new one goes.</p>
          <Does does="Make another one" ask={() => asks<You>("another-that-waits")} then={(its) => now(its, ANOTHER)} />
        </Part>
      )}
    </>
  );
}

const WRITTEN = <p>It isn't on this computer any more. Keep it where you will find it in a year: nobody can show it to you again.</p>;
const ANOTHER = <p>You have another spare key. Write it down now.</p>;

/** Another spare key of theirs, until they have typed it. Somebody else can have asked for it, and only they can know that. So it always says what they do then. */
function Another({ next: { from, counts, isHere }, now, went }: { next: Next; now: (its: You, says: ReactNode) => void; went: (its: HowItWent, done: string) => void }) {
  return (
    <>
      {isHere && (
        <TheSpareKey title="Your new spare key" show={theirSpare} written={(last) => asks<You>("written", { last })} then={(its) => now(its, WRITTEN)}>
          With it you get in on another computer at once. It still lies on this one, where a thief would find it, too. Write it on paper, or put it where you keep your passwords.
        </TheSpareKey>
      )}
      <Part title={counts ? "Your new spare key counts now" : `Another spare key counts from ${from}`} isOpen={!isHere}>
        {counts ? (
          <>
            <p>{isHere ? "Write it down first. Then you type it here." : "Type it here once. All of your maps get a new key, and the one from before opens nothing any more. Links that you have given to others stay as they are."}</p>
            <p>Your other computers go out with it, and each comes in again with the new one. A phone is connected here once more.</p>
            {!isHere && <WithTheKey label="Your new spare key" does="Take the new one" ask={(spare) => asks<HowItWent>("lock-out", { spare })} then={(its) => went(its, "From now on only your new spare key is good.")} />}
          </>
        ) : (
          <>
            <p>Until then only the one from before locks out a computer. When you have that one again, you don't need the new one.</p>
            <WithTheKey label="Your spare key from before" does="I have found it" ask={(spare) => asks<You>("found", { spare })} then={(its) => now(its, <p>Good. The new one is gone, and everything is as it was before.</p>)} />
          </>
        )}
        <p>
          <b>You haven't asked for it?</b> Then somebody else has your key. Lock them out now, under "I have lost a computer", with the spare key that you have.
        </p>
        {!isHere && (
          <>
            <p>Have you lost the new one, too? Then make one more, and the thirty days begin anew.</p>
            <Does does="Make one more" isQuiet ask={() => asks<You>("another-that-waits")} then={(its) => now(its, ANOTHER)} />
          </>
        )}
      </Part>
    </>
  );
}

const Over = ({ title = "Your key, and your computers", children }: { title?: string | undefined; children: ReactNode }) => (
  <>
    <h1>{title}</h1>
    <p role="status">{children}</p>
  </>
);

/* ---------- a phone, or another browser ---------- */

type Came = { is: "nobody" } | { is: "here"; name: string } | { is: "over"; why?: string };
type Number = { is: "connected"; name: string; you: You } | { is: "wrong" } | { is: "over"; why?: string };
const EVERY = 1_500;

function Browsers({ all, now }: { all: OneBrowser[] | null; now: (its: You, says: ReactNode) => void }) {
  const [link, setLink] = useState(""); // as long as a code is good
  const [why, setWhy] = useState("");
  const over = (its: { why?: string }) => (setWhy(its.why ?? "This code isn't good any more. It was for ten minutes, and for one browser."), setLink(""));
  const makes = <Does does={why ? "Make a new code" : "Connect a browser"} ask={() => asks<{ link: string }>("connect")} then={(its) => (setWhy(""), setLink(its.link))} />;
  return (
    <Part title="Your phone, and other browsers" isOpen={all !== null && all.length > 0}>
      <p>Connect one, and all of your maps stand there, also those that come later. It can read and ask, and nothing else.</p>
      {all?.map(({ id, name, since, isLeaving }) => (
        <div className="browser" key={id}>
          <p>
            <b>{name}</b>
            {isLeaving ? " is out, but at some map that couldn't be reached. The next look at your maps ends it there, too." : `, connected on ${since}`}
          </p>
          {!isLeaving && <Does does="Disconnect" says={`Disconnect ${name}`} isQuiet ask={() => asks<{ you: You; but: string | null }>("disconnect", { id })} then={({ you, but }) => now(you, <p>{but ?? `${name} gets in nowhere any more, and each of your maps gets a new key.`}</p>)} />}
        </div>
      ))}
      {all && all.length > 0 && <p className="quiet">When you have lost one of them, or don't need it any more, disconnect it here. One that hasn't come for thirty days goes by itself.</p>}
      {all === null ? (
        <p>Which ones you have connected can't be said right now, because the hub doesn't answer.</p>
      ) : link ? (
        <Code key={link} link={link} over={over} then={({ you, name }) => now(you, <p>{name} is connected. All of your maps stand there now.</p>)} />
      ) : (
        <>
          <div role="status">{why && <p>{why}</p>}</div>
          {makes}
        </>
      )}
    </Part>
  );
}

/** It stands there until somebody has typed the number of their browser. */
function Code({ link, over, then }: { link: string; over: (its: { why?: string }) => void; then: (its: { you: You; name: string }) => void }) {
  const [came, setCame] = useState("");
  const [says, setSays] = useState("");
  const place = useRef<HTMLElement>(null);
  useEffect(() => keyboardTo(place.current), []); // the button that has made it is gone
  useEffect(() => {
    if (came) return;
    let timer = 0;
    const look = async () => {
      const its = await asks<Came>("waits"); // when the hub is silent for a moment, the next look hears it
      if ("is" in its && its.is === "over") return over(its);
      if ("is" in its && its.is === "here") return setCame(its.name);
      timer = window.setTimeout(look, EVERY);
    };
    timer = window.setTimeout(look, EVERY);
    return () => clearTimeout(timer);
  }, [came]);

  const typed = async (number: string): Promise<Extract<Number, { is: "connected" | "over" }> | No> => {
    const its = await asks<Number>("number", { number });
    return "is" in its && its.is === "wrong" ? { cannot: "That isn't the number which that browser shows. Look at it once more." } : (its as Extract<Number, { is: "connected" | "over" }> | No);
  };
  if (came)
    return (
      <>
        <p role="status">
          <b>{came}</b> has opened it, and shows a number with six digits.
        </p>
        <p>When your own browser shows no number, somebody else was faster. Then type nothing, and close this window.</p>
        <Typed label="The number that your browser shows" most={9} digits isFirst does="Connect it" ask={typed} then={(its) => (its.is === "over" ? over(its) : then(its))} />
      </>
    );
  return (
    <>
      <p>Point the camera of your phone at this code, and open what it finds. For another browser, open the link there. Both are good for ten minutes, for one browser, and for nobody but you.</p>
      <Scan link={link} />
      <p className="key">
        <code ref={place} tabIndex={-1}>
          {link}
        </code>
      </p>
      <div className="does">
        <button className="or" onClick={() => void copyWords(link, place.current!).then((is) => setSays(is ? "Copied. Open it in your other browser." : "It is marked, so you can copy it yourself."))}>
          Copy
        </button>
        <p role="status">{says}</p>
      </div>
    </>
  );
}

const AROUND = 4; // so much around it has to stay light

/** Dark on light, also on a dark screen: some cameras read nothing else. */
function Scan({ link }: { link: string }) {
  const rows = codeToScan(link);
  const size = rows.length + 2 * AROUND;
  const dark = rows.flatMap((row, y) => row.flatMap((isDark, x) => (isDark ? `M${x + AROUND} ${y + AROUND}h1v1h-1z` : [])));
  return (
    <svg className="scan" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" role="img" aria-label="A code for the camera of a phone. It says the same as the link under it.">
      <path fill="#fff" d={`M0 0h${size}v${size}h-${size}z`} />
      <path fill="#000" d={dark.join("")} />
    </svg>
  );
}

/* ---------- the spare key ---------- */

/** The app has it, and hands it over when they want to see it. */
async function theirSpare() {
  const its = await asks<{ spare: string; hub?: string }>("show");
  if ("cannot" in its) return its;
  return { spare: its.spare, ...(its.hub && { more: <>Your maps stand in a hub of your own. Write that down, too: <b>{its.hub}</b></> }) };
}
const OnThisComputer = ({ then }: { then: (you: You) => void }) => (
  <TheSpareKey show={theirSpare} written={(last) => asks<You>("written", { last })} then={then}>
    With it you lock out a computer that you have lost, and you get in again when you have none left. It still lies on this computer, where a thief would find it, too. Write it on paper, or put it where you keep your passwords.
  </TheSpareKey>
);

/* ---------- how it has gone ---------- */

const maps = (n: number) => (n === 1 ? "One map" : `${n} maps`);
const MOST_NAMES = 10; // whoever has found a computer can have written thousands on a list
const names = (its: readonly string[]) => `${its.slice(0, MOST_NAMES).map((name) => `"${name}"`).join(", ")}${its.length > MOST_NAMES ? ` and ${its.length - MOST_NAMES} more` : ""}`;

/** What somebody has to look at stands here by its name, and everything else only as a number. "done" is what is true as soon as no map waits any more. */
function Went({ its: { you, maps: all, says }, done }: { its: HowItWent; done: string }) {
  const moved = all.filter((one) => one.is === "moved");
  const [withNews, shared] = [moved.filter((one) => one.says.length), moved.filter((one) => one.people.length)];
  const haveIt = moved.length > 0 && `${maps(moved.length)} ${moved.length === 1 ? "has" : "have"} a new key`;
  const waits = `${you.waits.length === 1 ? "one is" : `${you.waits.length} are`} still waiting`;
  return (
    <>
      <p>
        <b>{you.waits.length === 0 ? done : haveIt ? `${haveIt}, and ${waits}.` : "No map could be reached."}</b>
        {you.waits.length === 0 && haveIt && ` ${haveIt}.`}
      </p>
      {you.is === "here" && <p>You have a new spare key. One from before opens nothing any more, so write down the new one now.</p>}
      {says.map((one) => (
        <p key={one}>{one}</p>
      ))}
      {withNews.slice(0, MOST_NAMES).map(({ name, short, says: here }) => (
        <div key={short}>
          <p>
            At <b>"{name}"</b>:
          </p>
          <ul>
            {here.map(({ says: one, type }) => (
              <li key={one}>
                {one} {type && <Line says={type} />}
              </li>
            ))}
          </ul>
        </div>
      ))}
      <More all={withNews} says="where something has come or changed" />
      {shared.length > 0 && (
        <div>
          <p>Who else gets in at your maps. Whoever has had your key can have let somebody in, so look at it once. What stands behind a map shows everybody there, and with it you take somebody off:</p>
          <ul>
            {shared.slice(0, MOST_NAMES).map(({ name, short, people }) => (
              <li key={short}>
                <b>"{name}"</b>: {names(people)}. <Line says={`people ${short}`} />
              </li>
            ))}
          </ul>
          <More all={shared} says="at which others get in" />
        </div>
      )}
      {moved.some(({ knows }) => knows > 0) && (
        <p>
          Whoever has the lost computer still knows the links to {moved.length === 1 ? "this map" : "these maps"}, like everybody who has got one. You can end a link, and make a new one: <Line says="links" />
        </p>
      )}
    </>
  );
}
const More = ({ all, says }: { all: readonly unknown[]; says: string }) =>
  all.length > MOST_NAMES && (
    <p>
      There are {all.length - MOST_NAMES} more maps {says}. To see them: <Line says="links" />
    </p>
  );

function Waits({ you: { waits }, went }: { you: You; went: (its: HowItWent) => void }) {
  return (
    <div className="waits">
      <p>
        <b>The computer that you have locked out still gets in at {waits.length === 1 ? "one map" : `${waits.length} maps`}:</b> {names(waits)}. {waits.length === 1 ? "It" : "They"} couldn't be reached. Whatever command you type next tries it once more, and so does this:
      </p>
      <Does does="Try it once more" ask={() => asks<HowItWent>("go-on")} then={went} />
    </div>
  );
}

createRoot(document.getElementById("app")!).render(
  <main className="alone">
    <Alone />
  </main>,
);
