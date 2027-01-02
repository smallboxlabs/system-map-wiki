// The whole page: on the left the map, the same as a list, or the questions, and beside it the page of what was clicked.

import { type MouseEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { findPage, inShort, level, named, type News, newsSince, opensAt, pageAt, partNamed, type Question, questionsAt, type Remark, wayTo } from "../core/index.ts";
import { About, HOW_TO_READ, Instructions, Labs, WhatItIs } from "./About.tsx";
import { addressAt, go, hrefOf, sayLooks, useAddress, useSaid, useUnder, useView, type View } from "./address.ts";
import { Ask } from "./Ask.tsx";
import { AsSeen, AsText } from "./AsText.tsx";
import { answerAt, Asked, type Doing, TooLate } from "./Asked.tsx";
import { type ItsLink, type SignIn, type TheirComputer, whyShut } from "./at-this-link.ts";
import { CopyForAI } from "./CopyForAI.tsx";
import type { Typed } from "./Fields.tsx";
import { hasGoneAlong, waitsToGoAlong } from "./from-a-file.ts";
import { Edge, itsWidth, withSide } from "./Edge.tsx";
import { type Here, HereContext, useHere } from "./here.ts";
import { HOW_IT_LOOKS, HowItLooks, useCanChoose } from "./HowItLooks.tsx";
import { List } from "./List.tsx";
import { IS_OPEN, type Looks } from "./looks.ts";
import { makeRoom, whereTheyWere } from "./newest.ts";
import { Page, Top } from "./Page.tsx";
import { Picture } from "./Picture.tsx";
import { Questions } from "./Questions.tsx";
import { askedHere, keepAsked, keepLooks, keepName, keepTyped, keepWidth, looksHere, nameHere, takeTyped } from "./remembered.ts";
import { ADDRESS } from "./sent.ts";
import { type Everything, useWiki, type Ways, type Wiki as TheWiki } from "./server.ts";
import { type Since, useSince } from "./since.ts";
import { Share } from "./Share.tsx";
import { comeTo, keyboardTo, showAll } from "./sight.ts";
import { OnTheirComputer, SignInAgain, SignInFirst } from "./SignIn.tsx";
import { Start } from "./Start.tsx";
import { Back, TakeItAlong } from "./TakeItAlong.tsx";
import { addressOf, AS_SEEN, AS_TEXT, BESIDE, insideOf, type Known, whereIs } from "./where.ts";
import { useNarrow, usePhone } from "./window.ts";

const TITLE = "#title";
const LOOKS = ".looks";
const INFO = `.info:not(${LOOKS})`;
const FOLD = ".fold";
const OPEN = ".left [aria-current=page]:not(.title)"; // what is open, as the picture or the list shows it. When it is the frame, all of the picture is about it, and it begins at its top
/** What takes the place of everything here, and what the window is called then. */
const ONLY_TEXT = { [AS_TEXT]: { Shows: AsText, title: "As text" }, [AS_SEEN]: { Shows: AsSeen, title: "How it looks, as a file" } };
const VIEWS: Record<View, string> = { map: "Map", list: "List", questions: "Questions" };
const GONE = "A question is deleted when the map has its answer, or when it doesn't matter any more.";
const HERE_NOW = "It is here now, and only you can see it.";
const ASKED = "Saved. Nobody gets a message about it, so tell somebody who would know.";
const askedAt = ({ isTheirs }: ItsLink) =>
  isTheirs
    ? "Saved, and everybody who can ask here can read it. Nobody gets a message about it, so tell somebody who would know."
    : "Saved, and everybody who can ask here can read it. Nobody gets a message about it, so tell whoever has sent you the map.";
const ANSWERED = "Saved.";
const TAKEN_BACK = "You have taken your question back.";
const NEWER_PAGE = "There is a newer version of this page. It comes as soon as you have sent or deleted what you have typed.";

export const App = () => <Shown {...useWiki()} />;

/** The map, wherever it has come from. */
export function Shown({ all, trouble, signIn = null, computer = null, isOlder = false, askNow, ways }: TheWiki) {
  if (!all && signIn) return <SignInFirst signIn={signIn} trouble={trouble} />;
  if (all) return <Wiki all={all} trouble={trouble} signIn={signIn} computer={computer} isOlder={isOlder} askNow={askNow} ways={all.sent && !all.toTry && !all.link && !all.file ? null : ways} />;
  return (
    <Instead>
      <p>{trouble || "Reading the map"}</p>
      {trouble && <Back />}
      {trouble && <WhatItIs />}
    </Instead>
  );
}

/** What stands there instead of a map. Whoever hears the page and doesn't see it needs a heading there, too. */
export const Instead = ({ children }: { children: ReactNode }) => (
  <main className="wait">
    <h1 className="unseen">System Map Wiki</h1>
    {children}
  </main>
);

type It = { all: Everything; trouble: string; signIn: SignIn | null; computer: TheirComputer | null; isOlder: boolean; askNow: () => Promise<Everything | null>; ways: Ways | null };

function Wiki({ all: { map, wrong, questions, shared, you, canShare, sent, number, toTry, drawings, texts, inside, login, link, file }, trouble, signIn, computer, isOlder, askNow, ways }: It) {
  const itsPlace = ADDRESS || (file ? `a file: ${map.name}` : map.name); // anybody can give a map the same name as another one
  const [mine, setMine] = useState(() => askedHere(itsPlace)); // what somebody has asked in this browser
  const [ever, setEver] = useState<readonly Question[]>(questions); // and everything that has stood here since this page was opened
  useEffect(() => setEver((all) => [...without(all, questions), ...questions]), [questions]);
  const gone = without(ever, questions);
  const known: Known = { map, questions: [...questions, ...gone, ...mine] };

  const address = useAddress();
  const under = useUnder();
  const said = whereIs(known, address).page;
  const beside = BESIDE.includes(said) ? said : ""; // what stands beside the map now and is no part of it. The map stays as it was
  const onlyText = named(ONLY_TEXT, said);
  const isAsText = onlyText !== undefined;
  const { page: asked, question, part } = whereIs(known, beside || isAsText ? under : address);
  const chosen = useView();
  const view: View = asked === "questions" ? "questions" : chosen;
  const open = asked === "questions" ? "" : asked;
  const page = pageAt(map, open);
  const [lit, setLit] = useState<readonly string[]>([]);
  const [sought, setSought] = useState(""); // what they look for in the list. It is still there when they come back to it

  // under the map the page folds away into one line, and the map has all the room. What is open stays open
  const [folded, setFolded] = useState({ page: false, beside: false });
  const which = beside ? "beside" : "page";
  const isNarrow = useNarrow();
  const isPhone = usePhone();
  const isFolded = isNarrow && folded[which];
  const fold = (what: typeof which, now: boolean) => setFolded((all) => ({ ...all, [what]: now }));

  const since = useSince(map, questions, file || toTry || (sent && !link) ? null : itsPlace, beside || isAsText || isFolded ? undefined : page);
  const lookedLast = useMemo(() => link?.before ?? asTheyWere(ever, since.asked), [link?.before, since.asked]); // what stood there when they were here last. The hub knows that better than this browser
  const first = useMemo(() => new Map(lookedLast.map((q) => [q.id, q.answers.length])), [lookedLast]);
  const isWhole = wrong.length === 0;
  const [enters, setEnters] = useState(""); // the box whose door somebody has just clicked, when a map of its own is behind it
  const onEntered = useCallback(() => setEnters(""), []);
  const [taken, setTaken] = useState(() => (waitsToGoAlong() ? null : questions)); // what had gone along when somebody last copied or saved a map from a file
  const saidLooks = useSaid();
  const [ownLooks, setOwnLooks] = useState(() => looksHere(itsPlace));
  const looks = saidLooks ?? ownLooks;
  const hasSaid = saidLooks !== null;
  /** What a link has said, and what somebody changes then, stays in the address. So their own way to see this map is there again when they come without it. */
  const onLooks = useCallback((its: Looks) => (hasSaid ? sayLooks(its) : (setOwnLooks(its), keepLooks(itsPlace, its))), [itsPlace, hasSaid]);
  const here = useMemo<Here>(
    () => ({
      map, questions, since, shared, you, canShare, sent, number, toTry, link, file, onTaken: () => (setTaken(questions), hasGoneAlong()), inside, login, enters, onEntered, ways, drawings, texts, isWhole, open, question, part, lit, looks, onLooks, paper: null,
      isNew: (q) => q.answers.length > (first.get(q.id) ?? -1),
      isMine: (q) => mine.some(({ id, at, words }) => id === q.id && at === q.at && words === q.words),
    }),
    [map, questions, since, shared, you, canShare, sent, number, toTry, link, file, inside, login, enters, ways, drawings, texts, isWhole, open, question, part, lit, looks, first, mine],
  );
  const seen = useMemo(() => (part === null ? null : level(map, part)), [map, part]);

  const [waited] = useState(() => takeTyped(itsPlace)); // they were at the login of a company, and come back to what they have typed
  const [words, setWords] = useState<Record<string, string>>(waited?.words ?? {}); // everything that somebody has typed and not yet saved
  const [sending, setSending] = useState<readonly string[]>([]); // the fields of which the words are on their way right now
  const [who, setWho] = useState(() => waited?.who || nameHere());
  const [saved, setSaved] = useState("");
  const [savedWith, setSavedWith] = useState<readonly Question[] | null>(null); // what stood there in that moment
  const [unfolded, setUnfolded] = useState<Record<string, boolean>>({});
  const unfold = (id: string, now: boolean) => setUnfolded((all) => ({ ...all, [id]: now }));
  const [before, setBefore] = useState(lookedLast); // the questions as they were when somebody last went somewhere, or saved something
  const [then, setThen] = useState(lookedLast);
  if (then !== lookedLast) {
    setThen(lookedLast); // the hub has said it later than it gave the map, or somebody is here anew
    setBefore(lookedLast);
  }
  const news = useMemo(() => newsSince(before, questions).slice(-3).reverse(), [before, questions]);
  const [goTo, setGoTo] = useState({ place: "", see: ".page" }); // where the keyboard goes now, and what has to be in sight. Without a place it stays where it is

  const [width, setWidth] = useState(itsWidth); // of the page beside the map
  const [isCopying, setIsCopying] = useState(false);

  const title = onlyText ? onlyText.title : beside === "about" ? HOW_TO_READ : beside === "looks" ? HOW_IT_LOOKS : beside ? map.instructions?.title : page?.title;
  useEffect(() => {
    document.title = title ? `${title} · ${map.name}` : map.name;
  }, [title, map.name]);

  // another picture begins at its upper left corner, also when somebody has moved the last one. The keyboard comes after this, so what it is on stays in sight.
  // Of the names above it the last ones are in sight, when there are more than there is room for
  useEffect(() => {
    for (const its of [".picture", ".left:has(.picture)"]) document.querySelector(its)?.scrollTo(0, 0);
    document.querySelector("header nav")?.scrollTo(10_000, 0);
  }, [part]);

  // what is open is in sight on the left too, when the picture or the list is larger than its place
  useEffect(() => {
    const words = document.querySelector(`${OPEN}.arrow text`); // an arrow can be longer than its place, so its words count
    const its = words ?? document.querySelector(OPEN);
    const [at, place] = [its?.getBoundingClientRect(), its?.closest(".left")?.getBoundingClientRect()];
    const isAtTheEdge = words && at && place && (at.top < place.top + 14 || at.bottom > place.bottom - 34); // its note stands under them
    its?.scrollIntoView({ block: isAtTheEdge ? "center" : "nearest", inline: "nearest" });
  }, [open, question, part, view, isFolded, isAsText]);

  // and so is everything that somebody lets stand out there, whatever is open
  const always = looks.circle || (looks.focus === IS_OPEN ? "" : looks.focus);
  useEffect(() => {
    if (always) showAll([...document.querySelectorAll(".left .picture .out")]);
  }, [always, part, view, looks.whole]);

  // and the question that the address names is in sight on its page
  useEffect(() => {
    if (question) document.getElementById(question)?.scrollIntoView({ block: "nearest" });
  }, [open, question]);

  // the keyboard follows: to the page that has opened, to the question that was just asked, or back to where somebody was in the picture
  useEffect(() => {
    if (!goTo.place) return;
    const place = document.querySelector<HTMLElement | SVGElement>(goTo.place);
    if (place && goTo.place !== TITLE) return comeTo(place);
    keyboardTo(document.querySelector<HTMLElement>(isFolded && !isAsText ? FOLD : TITLE));
    document.querySelector(goTo.see)?.scrollIntoView({ block: "nearest" }); // in a narrow window the page stands under the picture
  }, [goTo]);

  // whoever comes to a question of theirs that is gone knows it now, so the first page doesn't have to say it any more. When all of them are gone, or nobody knows, it isn't said
  const missed = link && link.is !== "open" ? [] : mine.filter((q) => !q.seen && !questions.some((x) => x.id === q.id));
  const wasSeen = (id: string) => setMine(keepAsked(itsPlace, (all) => all.map((q) => (q.id === id ? { ...q, seen: true } : q))));
  useEffect(() => {
    if (missed.some((q) => q.id === question)) wasSeen(question);
  }, [question, questions]);

  const typed: Typed = {
    words: (field) => named(words, field) ?? "",
    onWords: (field, now) => {
      setSaved("");
      setWords((all) => ({ ...all, [field]: now }));
    },
    isSending: (field) => sending.includes(field),
    onSending: (field, now) => setSending((all) => [...all.filter((one) => one !== field), ...(now ? [field] : [])]),
    who,
    onWho: setWho,
  };
  /** What somebody has done here is no news to them. What others have done in that same moment is. */
  const heardOnly = (q: Question, now: Everything | null, says: string) => {
    const had = (link?.is === "silent" && now?.link?.before) || questions;
    if (now) setBefore([...without(had, [q]), ...now.questions.filter((x) => x.id === q.id)]);
    setSavedWith(now && now.questions);
    setSaved(says);
  };
  /** It is saved: the field is empty again, the page says so, and the keyboard goes to that place. */
  const done = async (q: Question, field: string, says: string, place: string) => {
    if (!you) keepName(who.trim());
    heardOnly(q, await askNow(), says);
    setWords((all) => ({ ...all, [field]: "" }));
    setGoTo({ place, see: ".page" });
  };
  const onAsked = (q: Question) => {
    setMine(keepAsked(itsPlace, (all) => [...all, { id: q.id, at: q.at, words: q.words }]));
    unfold(q.id, true);
    return done(q, q.at, toTry || file ? HERE_NOW : link ? askedAt(link) : ASKED, at(q.id));
  };
  const doing: Doing = {
    typed,
    unfolded,
    onUnfold: unfold,
    onAnswered: (q) => done(q, q.id, toTry || file ? HERE_NOW : ANSWERED, at(answerAt(q.id, q.answers.length))),
    onDeleted: async (q) => {
      wasSeen(q.id);
      const now = await askNow();
      leave(page ? its : "/questions", TITLE, ".page");
      heardOnly(q, now, link && !link.canDelete ? TAKEN_BACK : "Deleted.");
    },
  };
  const hasWords = Object.values(words).some(Boolean) || (file !== null && questions !== taken); // and what somebody has asked at a map from a file stands nowhere else
  const goesToTheLogin = useRef(false);
  useEffect(() => {
    if (!hasWords) return;
    const stay = (e: BeforeUnloadEvent) => {
      if (!goesToTheLogin.current) return e.preventDefault(); // the browser asks before it throws away what somebody typed
      goesToTheLogin.current = false; // and there it waits for them
    };
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [hasWords]);
  const waitsForThem = isOlder && (hasWords || sought !== "");
  useEffect(() => {
    if (isOlder && !waitsForThem && !isCopying) makeRoom();
  }, [isOlder, waitsForThem, isCopying]);
  useEffect(whereTheyWere, []); // this comes after everything else that moves something into sight
  const leavesForTheLogin = (isLeaving: boolean) => {
    goesToTheLogin.current = isLeaving && hasWords;
    keepTyped(itsPlace, isLeaving ? { words, who } : null);
  };

  /** A click on a link to a page of the map opens it here, unless somebody wants it in another window. The picture stays, as long as the page is seen in it. */
  const follow = (e: MouseEvent) => {
    const link = (e.target as Element).closest("a[href]");
    const to = addressAt(link);
    if (to === null || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const next = whereIs(known, to, part);
    if (BESIDE.includes(next.page)) return openBeside(next.page);
    if (named(ONLY_TEXT, next.page)) return toTheText(next.page);
    const isAboutThePicture = link?.closest("header nav") || to.includes("inside=");
    if (!isAboutThePicture) fold("page", false);
    if (next.question) unfold(next.question, true);
    leave(addressOf(known, nameOf(next), next.part), next.question ? at(next.question) : TITLE, next.part === part ? ".page" : ".picture", isAboutThePicture ? "map" : view);
    if (link?.matches(".door") && map.parts.some((p) => p.page === next.page && p.itsMap)) setEnters(next.page);
  };
  const itself = addressOf(known, nameOf({ page: open, question }), part); // the address of what is open now
  const its = addressOf(known, open, part); // and of the page, when that is a question on it
  /** The map stays as it is, also in what is open there. That comes back when this goes. Whoever wants to see it in another way needs the picture beside that. */
  const openBeside = (what: string) => {
    fold("beside", false);
    leave(`/${what}`, TITLE, ".page", what === "looks" ? "map" : view, beside ? under : itself);
  };
  const closeBeside = () => leave(under, beside === "looks" ? LOOKS : INFO, ".page");
  /** All of it as text takes the place of everything here, and so does how they see it. What somebody has typed is still there when they come back. */
  const toTheText = (which: string) => {
    setIsCopying(false);
    leave(`/${which}`, TITLE, ".as-text", view, itself);
  };
  const leaveTheText = () => leave(under, TITLE, ".page");
  const leave = (to: string, place: string, see: string, next: View = view, from?: string) => {
    setSaved("");
    setBefore(questions);
    setLit([]);
    setGoTo({ place, see });
    go(to, next, from);
  };
  /** Somebody points at a step, or comes to it with the keyboard: what it leads to lights up in the picture. */
  const light = (e: { target: EventTarget }) => {
    const links = (e.target as Element).closest(".steps li, .different li")?.querySelectorAll("a[href]") ?? [];
    const now = [...links].flatMap((a) => addressAt(a)?.slice(1) ?? []);
    const arrows = now.filter((to) => to.startsWith("arrows/"));
    const next = arrows.length ? arrows : now;
    if (next.join() !== lit.join()) setLit(next);
  };
  const foldAway = (now: boolean) => {
    setSaved("");
    fold(which, now);
  };
  /** Escape brings the keyboard back to the map, to what is open there. It takes nobody anywhere else: the way back is the names above the picture. */
  const backToTheMap = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
    if (isAsText) return leaveTheText();
    const form = (e.target as Element).closest("form");
    if (form) return comeTo((form.closest<HTMLElement>(".one") ?? document.querySelector<HTMLElement>(TITLE))!); // what was typed stays
    if (beside) return closeBeside();
    if (isNarrow) foldAway(true);
    setGoTo({ place: OPEN, see: ".left" });
  };
  useEffect(() => {
    document.addEventListener("keydown", backToTheMap);
    return () => document.removeEventListener("keydown", backToTheMap);
  });

  const way = wayTo(map, part).map((p) => ({ to: insideOf(map, p.name), name: p.title })); // which picture this is, and not what was clicked in it
  const names = way.length ? way : [{ to: "/", name: map.name }];
  const now = beside ? "" : its;
  const inOneLine = title ?? (open || (partNamed(map, opensAt(map))?.title ?? map.name));

  const stay = page && !beside ? questionsAt(gone.filter((q) => named(words, q.id)?.trim()), [open]) : []; // deleted while somebody was typing an answer here
  const [wanted, wantedHere] = [known.questions.find((q) => q.id === question), questions.find((q) => q.id === question)];
  const isUnknown = link !== null && link.is !== "open"; // then nobody knows whether it is gone
  const isGone = question !== "" && !wantedHere && !isUnknown && !stay.some((q) => q.id === question);
  const tooLate = Object.entries(words).flatMap(([field, its]) => {
    const isQuestion = !field.includes("/");
    const isThere = isQuestion ? isUnknown || [...questions, ...stay].some((q) => q.id === field) : pageAt(map, field) !== undefined;
    return !its.trim() || isThere ? [] : [{ field, its, says: isQuestion ? answeredTooLate(gone.find((q) => q.id === field)) : `What you have typed at ${field} isn't sent, because that isn't on the map any more.` }];
  });
  const toIt = isUnknown ? wanted : wantedHere; // whoever gets a link to a question that is gone finds nothing there
  const toGive = toIt ? { at: itself, name: inShort(toIt.words) } : { at: addressOf(known, page ? open : "", part), name: (page ?? partNamed(map, part))?.title ?? map.name };
  /** This comes before everything else, whatever the page shows. */
  const toKnow = (
    <>
      <div role="alert">
        {trouble && <p className="trouble">{trouble}</p>}
        {waitsForThem && <p className="trouble">{NEWER_PAGE}</p>}
      </div>
      {signIn && <SignInAgain signIn={signIn} onLeaves={leavesForTheLogin} />}
      {computer && <OnTheirComputer computer={computer} onLeaves={leavesForTheLogin} />}
    </>
  );
  if (onlyText)
    return (
      <HereContext value={here}>
        <onlyText.Shows under={under} back={leaveTheText}>
          {toKnow}
        </onlyText.Shows>
      </HereContext>
    );
  return (
    <HereContext value={here}>
      <div className={isFolded ? "wiki folded" : "wiki"} style={withSide(width)} onClick={follow}>
        <header>
          <Back />
          {/* Chrome doesn't move a name into sight when a sliver of it can be seen */}
          <nav aria-label="Where you are on the map" onFocus={({ target }) => target.scrollIntoView({ block: "nearest", inline: "nearest" })}>
            {names.map(({ to, name }, i) => {
              const isLast = i === names.length - 1;
              const Name = isLast ? "h1" : "span";
              return (
                <Name key={to}>
                  {i > 0 && <i aria-hidden>›</i>}
                  {to === now ? <b aria-current="location">{name}</b> : <a href={hrefOf(to)} aria-current={isLast ? "location" : undefined}>{name}</a>}
                </Name>
              );
            })}
          </nav>
          <div className="tools">
            <div className="views" role="group" aria-label="What you see on the left">
              {(Object.keys(VIEWS) as View[]).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => go(beside ? address : itself, v, under)}>
                  {VIEWS[v]}
                  {v === "questions" && questions.length > 0 && <span className="count"> {questions.length}</span>}
                </button>
              ))}
            </div>
            {seen && <ToTheLooks isOpen={beside === "looks"} onClick={() => (beside === "looks" ? closeBeside() : openBeside("looks"))} />}
            <button type="button" className="info" aria-pressed={["about", "instructions"].includes(beside)} aria-label={HOW_TO_READ} title={HOW_TO_READ} onClick={() => (["about", "instructions"].includes(beside) ? closeBeside() : openBeside("about"))}>
              <svg viewBox="0 0 20 20" aria-hidden>
                <circle cx="10" cy="10" r="8.4" />
                <path d="M10 9.2v4.6M10 6.2v.1" />
              </svg>
            </button>
            {seen && (
              <button type="button" className="copy" aria-haspopup="dialog" title="Copy for AI" onClick={() => setIsCopying(true)}>
                <span>Copy</span> <b>AI</b>
              </button>
            )}
            <Share open={toGive.at === "/" ? null : toGive} />
          </div>
        </header>
        {toKnow}
        {!isWhole && (
          <section aria-label="What can't be read on this map">
            <Mistakes of={wrong} />
          </section>
        )}
        <main>
          <div className="left">
            {view === "list" && <List sought={sought} onSought={setSought} />}
            {view === "questions" && <Questions />}
            {view === "map" && <div className={looks.whole && !isPhone ? "picture whole" : "picture"}>{seen ? <Picture level={seen} /> : <p>There is no part on this map yet, so there is no picture.</p>}</div>}
          </div>
          <div className="page" key={beside || open} onMouseOver={light} onMouseLeave={() => setLit([])} onFocus={light} onBlur={() => setLit([])}>
            {!isNarrow && <Edge width={width} onWidth={(now) => (setWidth(now), keepWidth(now))} />}
            {isNarrow && (
              <button type="button" className="fold" aria-expanded={!isFolded} aria-label={`Under the map: ${inOneLine}`} title={isFolded ? "Open again" : "Fold away"} onClick={() => foldAway(!isFolded)}>
                <span>{inOneLine}</span>
                <svg viewBox="0 0 20 20" aria-hidden>
                  <path d="M4.5 7.5l5.5 5.5 5.5-5.5" />
                </svg>
              </button>
            )}
            <article aria-labelledby="title">
              {beside === "about" ? (
                <About />
              ) : beside === "looks" && seen ? (
                <HowItLooks level={seen} />
              ) : beside === "instructions" && map.instructions ? (
                <Instructions of={map.instructions} />
              ) : page && !beside ? (
                <Page page={page}>
                  {isGone && wanted && <p className="note">{`"${inShort(wanted.words)}" isn't there any more. ${GONE}`}</p>}
                  <Asked of={[...questionsAt(questions, [open]), ...stay]} doing={doing} />
                </Page>
              ) : wantedHere && !beside ? (
                <>
                  <Top above="a question" title="Its place isn't on the map any more" />
                  <p>It was asked at {wantedHere.at}.</p>
                  <Asked of={[wantedHere]} doing={doing} />
                </>
              ) : question && !beside ? (
                <>
                  <Top above="a question" title={isUnknown ? "This question can't be shown right now" : "This question isn't there any more"} />
                  {!isUnknown && <p>{GONE}</p>}
                  {link?.is === "shut" && <p>{whyShut(link)}</p>}
                </>
              ) : beside || open ? (
                <NotThere address={beside || open} />
              ) : (
                <Start gone={missed} />
              )}
            </article>
            {tooLate.map(({ field, its, says }) => (
              <TooLate key={field} says={says} words={its} onTaken={() => typed.onWords(field, "")} />
            ))}
            <div role="status">
              {saved && (!news.length || savedWith === questions) && <p>{saved}</p>}
              {saved && file && <TakeItAlong isShort />}
              {news.map((n) => (
                <New key={n.question.id} {...n} />
              ))}
            </div>
            {page && !beside && <Ask page={page} typed={typed} onAsked={onAsked} />}
          </div>
        </main>
        {sent && (
          <footer className="made">
            <WhatItIs>System Map Wiki</WhatItIs>, built by <Labs />
          </footer>
        )}
        {isCopying && seen && <CopyForAI level={seen} onClosed={() => setIsCopying(false)} />}
      </div>
    </HereContext>
  );
}

const without = <Q extends { id: string }>(all: readonly Q[], these: readonly { id: string }[]): Q[] => all.filter((q) => !these.some((x) => x.id === q.id));
/** The questions as somebody has seen them: those that stood there then, each with as many answers as it had. */
const asTheyWere = (all: readonly Question[], asked: Since["asked"]): Question[] => all.flatMap((q) => (Object.hasOwn(asked, q.id) ? [{ ...q, answers: q.answers.slice(0, asked[q.id]) }] : []));
/** The way to how somebody sees the map. Where there is nothing to choose, it isn't there. */
function ToTheLooks({ isOpen, onClick }: { isOpen: boolean; onClick: () => void }) {
  if (!useCanChoose() && !isOpen) return null;
  return (
    <button type="button" className="info looks" aria-pressed={isOpen} aria-label={HOW_IT_LOOKS} title={HOW_IT_LOOKS} onClick={onClick}>
      <svg viewBox="0 0 20 20" aria-hidden>
        <path d="M2.6 6.4h7.2M15.4 6.4h2M2.6 13.6h2M10.2 13.6h7.2" />
        <circle cx="12.6" cy="6.4" r="2.5" />
        <circle cx="7.4" cy="13.6" r="2.5" />
      </svg>
    </button>
  );
}

/** Whoever has gone elsewhere, or comes back from a login, doesn't see which question that was. */
const answeredTooLate = (to: Question | undefined): string => `Somebody has deleted the question ${to ? `"${inShort(to.words)}"` : "that you were answering"} in the meantime, so your answer isn't sent.`;
/** Where something with this name stands on the page. A name can have a full stop in it. */
const at = (id: string) => `[id="${id}"]`;
const nameOf = ({ page, question }: { page: string; question: string }) => (question ? `questions/${question}` : page);

/** What has happened while this page was open, in one line that leads there. When it is about the question that is open, its words stand there already. */
function New({ is, who, question: q }: News) {
  const { map, question: open } = useHere();
  const place = pageAt(map, q.at);
  if (is === "gone")
    return (
      <p>
        <b>Gone</b>: "{inShort(q.words)}"{place && <> at <a href={hrefOf(`/${q.at}`)}>{place.title}</a>{/[.?!]$/.test(place.title) ? "" : "."}</>}{" "}
        {q.answers.length ? "It was answered, so the map should say it now." : "Nobody had answered it."}
      </p>
    );
  return (
    <p>
      <b>New</b>: {who} {is === "answer" ? "answers" : "asks"}
      {q.id === open ? " " : ". "}
      <a href={hrefOf(`/questions/${q.id}`)}>{q.id === open ? "this question" : inShort(q.words)}</a>
      {q.id === open && "."}
    </p>
  );
}

function NotThere({ address }: { address: string }) {
  const { map } = useHere();
  const found = findPage(map, address);
  return <Top above={address} title={"cannot" in found ? found.cannot : address} />;
}

const MOST_MISTAKES = 50; // nobody reads more of them at once, and a stranger's map can have any number

/** One mistake doesn't hide the rest, and it doesn't hide itself either. Whoever has got a map from somebody can't mend it, but they hear that something may be missing. */
function Mistakes({ of }: { of: Remark[] }) {
  const { map, sent, file } = useHere();
  const says = map.isNewer
    ? "This map was made with a newer version of System Map Wiki than this one, so something may be missing here."
    : sent && !file
      ? "Something in this map can't be read here, so it may be missing. Everything else is shown."
      : `${of.length === 1 ? "Something here is wrong" : `${of.length} things here are wrong`}. Everything else is shown.`;
  return (
    <details className="mistakes" open={(!sent || file !== null) && of.length <= 3}>
      <summary>{says}</summary>
      {map.isNewer && (
        <p>
          The newest version shows all of it. On your own computer: <code>npx system-map-wiki@latest{sent && " open"}</code>
        </p>
      )}
      <ul>
        {of.slice(0, MOST_MISTAKES).map((r, i) => (
          <li key={i}>
            <code>
              {r.file}, line {r.line}
            </code>
            <br />
            {r.says}
          </li>
        ))}
        {of.length > MOST_MISTAKES && <li>And {of.length - MOST_MISTAKES} more.</li>}
      </ul>
      {file && <TakeItAlong isShort />}
    </details>
  );
}
