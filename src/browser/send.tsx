// The window in which somebody shares their map. The button Share opens it, in the wiki on their own computer. It shows what would go, sends it when they click, and gives
// the links. The page of the wiki does none of that, because every program on this computer can ask for the same as that page. What stands here comes only to whoever has opened it.

import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/newsreader/wght.css";
import "./style.css";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { AsISeeIt } from "./AsISeeIt.tsx";
import { Does, Line, Part, Says } from "./asking.tsx";
import { copyWords } from "./clipboard.ts";
import { type Looks, looksIn, withLooks } from "./looks.ts";
import { asks, untilItIsOver } from "./one-visit.ts";
import { keyboardTo } from "./sight.ts";

/* ---------- what the app says ---------- */

/** What goes along of what people have asked: only the questions, everything, or nothing of it. */
type Talk = "questions" | "all" | "none";
/** What would go, when something is different from what stands there, and what it "replaces". "mark" stands for exactly that, and a click counts for nothing else. "does" is what the button says. */
type Goes = { replaces: string[]; facts: [what: string, is: string][]; says: string[]; does: string; mark: string };
/**
 * The usual links to what stands there. Null: there is none yet, or somebody has ended it. "others" says how many more there are, and "seesAll" whether they see what somebody else
 * has made. "signIn" is the server at which whoever opens one has to sign in, too, or empty, and "inside" says in which boxes they can also look inside.
 */
type Links = { read: string | null; ask: string | null; others: number; seesAll: boolean; canMake: boolean; canAsk: boolean; signIn: string; inside: string };
/** "talk" is null when nobody has asked anything. "stands" says it when nothing is different, and "why" when nothing can go. "looks" is how they saw the map when they pressed Share. "done" is what has happened by their click. */
type Sharing = { map: string; short: string; talk: Talk | null; stands: string; goes: Goes | null; why: string; links: Links | null; looks: string; news: string[]; done?: string[] };

/* ---------- the window ---------- */

const NAME = "Share this map";

function Alone() {
  const [its, setIts] = useState<Sharing | null>(null);
  const [cannot, setCannot] = useState(""); // nothing could be looked up, and this is why
  const [talk, setTalk] = useState<Talk | null>(null);
  const [isLooking, setIsLooking] = useState(true);
  const [happened, setHappened] = useState<{ clicks: number; says: string[] }>({ clicks: 0, says: [] }); // it stands on top, and after a click the keyboard goes there
  const [isOver, setIsOver] = useState(false);
  const [saysIt, setSaysIt] = useState(false); // the links say how they see the map
  const [status, first] = [useRef<HTMLDivElement>(null), useRef<HTMLHeadingElement>(null)];
  const looks = useRef(0);

  /** What would go, and what stands there. Only the last look counts: somebody can choose another way before the one before has come back. */
  const look = async (chosen?: Talk) => {
    const nth = ++looks.current;
    setIsLooking(true);
    if (chosen) setTalk(chosen);
    const now = await asks<Sharing>("look", chosen ? { talk: chosen } : {});
    if (nth !== looks.current) return;
    setIsLooking(false);
    setCannot("cannot" in now ? now.cannot : "");
    if ("cannot" in now) return;
    setIts(now);
    setTalk(now.talk);
    if (now.news.length) setHappened(({ clicks, says }) => ({ clicks, says: [...says, ...now.news] })); // it is said once
  };
  const went = (now: Sharing) => {
    setIts(now);
    setTalk(now.talk);
    setHappened(({ clicks }) => ({ clicks: clicks + 1, says: [...(now.done ?? []), ...now.news] }));
  };
  const made = (mayAsk: boolean) => ({ link, news }: { link: string; news: string[] }) => {
    setIts((was) => was && { ...was, links: was.links && { ...was.links, [mayAsk ? "ask" : "read"]: link } });
    if (news.length) setHappened(({ clicks, says }) => ({ clicks, says: [...says, ...news] }));
  };

  useEffect(() => {
    void look();
    void untilItIsOver().then(() => setIsOver(true));
  }, []);
  useEffect(() => {
    if (happened.clicks) keyboardTo(happened.says.length ? status.current : first.current);
  }, [happened.clicks]);

  if (isOver)
    return (
      <>
        <h1>{NAME}</h1>
        <p>This window is over, and shows nothing any more. To open it again, press Share in the wiki.</p>
      </>
    );
  const why = cannot || its?.why;
  const seen = its && looksIn(`/${its.looks}`); // any program on this computer can have opened this window, so only what is known there counts
  const again = <Does does="Try it again" isQuiet waits={isLooking} ask={async () => (await look(talk ?? undefined), {})} then={() => {}} />;
  return (
    <>
      <h1>{its ? `Share "${its.map}"` : NAME}</h1>
      <p className="quiet">This window is for you alone.{its?.goes && " Nothing goes before you press the button."}</p>
      <div role="status" ref={status} tabIndex={-1}>
        {happened.says.map((says, nth) => (
          <Says key={nth} says={says} />
        ))}
      </div>
      {!its && !cannot && <p>One moment. The app looks at what would go, and at what stands there already.</p>}
      {why && (
        <section>
          <h2 ref={first} tabIndex={-1}>
            It can't go now
          </h2>
          <Says says={why} />
          {again}
        </section>
      )}
      {!why && its?.goes && (
        <section aria-busy={isLooking}>
          <h2 ref={first} tabIndex={-1}>
            What would go
          </h2>
          {its.goes.replaces.map((says) => (
            <Says key={says} says={says} />
          ))}
          <dl>
            {its.goes.facts.map(([what, is]) => (
              <div key={what}>
                <dt>{what}</dt>
                <dd>{is}</dd>
              </div>
            ))}
          </dl>
          {its.goes.says.map((says) => (
            <Says key={says} says={says} />
          ))}
          {talk && <Questions talk={talk} choose={look} />}
          <Does does={its.goes.does} waits={isLooking} ask={() => asks<Sharing>("send", { mark: its.goes!.mark, talk })} then={went} />
        </section>
      )}
      {!why && its?.stands && <p>{its.stands}</p>}
      {its?.links && seen && <AsISeeIt looks={seen} isOn={saysIt} onChange={setSaysIt} />}
      {its?.links && <TheLinks key={happened.clicks} links={its.links} seen={saysIt ? seen : null} made={made} />}
      {!why && its && !its.goes && talk && (
        <Part title="What goes along of the questions">
          <Questions talk={talk} choose={look} />
        </Part>
      )}
      {its?.links && <More short={its.short} links={its.links} />}
    </>
  );
}

const TALKS: Record<Talk, string> = {
  questions: "The questions, without names and answers",
  all: "The questions, with who has asked them, and what people have answered",
  none: "No questions",
};
const Questions = ({ talk, choose }: { talk: Talk; choose: (talk: Talk) => Promise<void> }) => (
  <fieldset>
    <legend>What people have asked here</legend>
    {(Object.keys(TALKS) as Talk[]).map((one) => (
      <label key={one} className="one-of">
        <input type="radio" name="talk" checked={talk === one} onChange={() => void choose(one)} />
        <span>{TALKS[one]}</span>
      </label>
    ))}
  </fieldset>
);

/* ---------- the links ---------- */

/** "seen" is how whoever opens one of them sees the map, when they say that. */
function TheLinks({ links: { read, ask, canMake, canAsk, signIn, inside }, seen, made }: { links: Links; seen: Looks | null; made: (mayAsk: boolean) => (its: { link: string; news: string[] }) => void }) {
  const whole = (link: string | null) => link && withLooks(link, seen);
  const more = `${inside && ` ${inside}`}${signIn && ` Before the map opens, they have to sign in at ${signIn}.`}`;
  return (
    <>
      <TheLink title="The link to read" link={whole(read)} canMake={canMake} mayAsk={false} made={made(false)}>
        Whoever has it can read the whole map, also when somebody passes it on.{more}
      </TheLink>
      {canAsk && (
        <TheLink title="The link to read and ask" link={whole(ask)} canMake={canMake} mayAsk made={made(true)}>
          Whoever has this one can also ask and answer there, and reads what others have asked and answered.{more}
        </TheLink>
      )}
    </>
  );
}

/** One of the usual two. When there is none, they can make it here. */
function TheLink({ title, children, link, canMake, mayAsk, made }: { title: string; children: ReactNode; link: string | null; canMake: boolean; mayAsk: boolean; made: (its: { link: string; news: string[] }) => void }) {
  const [says, setSays] = useState("");
  const its = useRef<HTMLElement>(null);
  const had = useRef(link);
  useEffect(() => {
    if (link && !had.current) keyboardTo(its.current); // the button that has made it is gone
    if (link !== had.current) setSays(""); // what they have copied isn't the one that stands there now
    had.current = link;
  }, [link]);
  const copy = async () => setSays((await copyWords(link!, its.current!)) ? "Copied." : "It is marked, so you can copy it yourself.");
  return (
    <section>
      <h2>{title}</h2>
      <p>{children}</p>
      {link ? (
        <>
          <code ref={its} className="link" tabIndex={-1}>
            {link}
          </code>
          <div className="does">
            <button className="or" aria-label={`Copy ${title.toLowerCase()}`} onClick={() => void copy()}>
              Copy
            </button>
            <p role="status">{says}</p>
          </div>
        </>
      ) : canMake ? (
        <Does does="Make this link" says={`Make this link: ${title.toLowerCase()}`} isQuiet ask={() => asks<{ link: string; news: string[] }>("link", { mayAsk })} then={made} />
      ) : (
        <p>You can't see whether there is one, and you can't make one. Whoever looks after the list of this map can give you one, or allow you to make your own.</p>
      )}
    </section>
  );
}

const More = ({ short, links: { others, seesAll } }: { short: string; links: Links }) => (
  <Part title="End a link, or take the map back">
    {others > 0 && <p>{others === 1 ? "There is one more link to this map, with a name of its own." : `There are ${others} more links to this map, each with a name of its own.`}</p>}
    {!seesAll && <p>Here you see only the links that you have made. Others can have made more.</p>}
    <p>To see {seesAll ? "all" : "your"} links, to end one, or to make one more, type this in a terminal: <Line says={`links ${short}`} /></p>
    <p>To take the map back, so that none of its links opens anything any more: <Line says={`take-back ${short}`} /></p>
    <p>It goes by itself when nobody has opened it for two years.</p>
  </Part>
);

createRoot(document.getElementById("app")!).render(
  <main className="alone">
    <Alone />
  </main>,
);
