// Words from a file, shown as words. Nothing in them is ever run.

import { createContext, Fragment, type HTMLAttributes, use } from "react";
import type { Block, Item, New, Span } from "../core/index.ts";
import { useHere, useLinks } from "./here.ts";

/** What is new on the page that stands open, since somebody was here last. Where nobody says so, nothing is, such as on paper. */
export const NONE: New["its"] = new Set();
export const NewHere = createContext(NONE);
const useIsNew = (...of: readonly (object | string)[]): boolean => {
  const its = use(NewHere);
  return of.some((one) => its.has(one));
};
/** Whoever hears the page doesn't see the line beside it. */
const IsNew = () => <span className="unseen">New: </span>;

/** Some words of a page. "of" is what they come from: pieces of the map, or facts as core gives them. When one of those is new, a line stands beside the words. */
export function Words({ as: As = "p", of, className = "", children, ...more }: { as?: "p" | "h2" | "h3" | "h4" | "pre" | "span" | "li"; of: readonly (object | string)[] } & HTMLAttributes<HTMLElement>) {
  const isNew = useIsNew(...of);
  return (
    <As {...more} className={`${className}${isNew ? " is-new" : ""}`.trim() || undefined}>
      {isNew && <IsNew />}
      {children}
    </As>
  );
}

export function Said({ of }: { of: readonly Block[] }) {
  return of.map((block, i) => <OneBlock key={i} block={block} />);
}

function OneBlock({ block }: { block: Block }) {
  switch (block.is) {
    case "paragraph":
      return (
        <Words of={[block]}>
          <Spans of={block.of} />
        </Words>
      );
    case "heading":
      return (
        <Words as="h4" of={[block]}>
          <Spans of={block.of} />
        </Words>
      );
    case "list": {
      const items = block.items.map((item, i) => <OneItem key={i} item={item} />);
      return block.numbered ? <ol>{items}</ol> : <ul>{items}</ul>;
    }
    case "quote":
      return (
        <blockquote>
          <Said of={block.of} />
        </blockquote>
      );
    case "code":
      return (
        <Words as="pre" of={[block]}>
          <code>{block.text}</code>
        </Words>
      );
    case "table":
      return (
        <table>
          <tbody>
            {block.rows.map((row, i) => (
              <Row key={i} row={row} />
            ))}
          </tbody>
        </table>
      );
    case "line":
      return <hr />;
  }
}

function Row({ row }: { row: readonly Span[][] }) {
  const isNew = useIsNew(row);
  return (
    <tr>
      {row.map((cell, i) => (
        <td key={i} className={isNew && i === 0 ? "is-new" : undefined}>
          {isNew && i === 0 && <IsNew />}
          <Spans of={cell} />
        </td>
      ))}
    </tr>
  );
}

/** What stands under a point has a line of its own, when it is new. */
function OneItem({ item }: { item: Item }) {
  const [first, ...rest] = item.of;
  const isNew = useIsNew(first ?? "");
  return (
    <li>
      {first?.is !== "paragraph" ? first && <OneBlock block={first} /> : isNew ? <Words as="span" of={[first]}><Spans of={first.of} /></Words> : <Spans of={first.of} />}
      <Said of={rest} />
    </li>
  );
}

function Spans({ of }: { of: readonly Span[] }) {
  return of.map((span, i) => <Fragment key={i}>{oneSpan(span)}</Fragment>);
}

function oneSpan(span: Span) {
  switch (span.is) {
    case "text":
      return span.text;
    case "code":
      return <code>{span.text}</code>;
    case "strong":
      return (
        <strong>
          <Spans of={span.of} />
        </strong>
      );
    case "stress":
      return (
        <em>
          <Spans of={span.of} />
        </em>
      );
    case "struck":
      return (
        <s>
          <Spans of={span.of} />
        </s>
      );
    case "break":
      return <br />;
    case "link":
      return <Link to={span.to} of={span.of} />;
  }
}

/** A link to a page of the map, or to the web. Nobody has looked at a map first that somebody sends, so there a link to the web is only words and an address. */
const Link = ({ to, of }: { to: string; of: readonly Span[] }) => {
  const { sent } = useHere();
  const leadsTo = useLinks();
  const isOutside = /^https?:/i.test(to);
  if (isOutside && sent) {
    const isItsAddress = of.length === 1 && of[0]!.is === "text" && of[0]!.text === to;
    return (
      <>
        {!isItsAddress && <><Spans of={of} />{" ("}</>}
        <code>{to}</code>
        {!isItsAddress && ")"}
      </>
    );
  }
  return (
    <a href={isOutside ? to : leadsTo(to)} {...(isOutside && { target: "_blank", rel: "noreferrer" })}>
      <Spans of={of} />
    </a>
  );
};
