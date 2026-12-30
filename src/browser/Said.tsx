// Words from a file, shown as words. Nothing in them is ever run.

import { Fragment } from "react";
import type { Block, Item, Span } from "../core/index.ts";
import { useHere, useLinks } from "./here.ts";

export function Said({ of }: { of: readonly Block[] }) {
  return of.map((block, i) => <OneBlock key={i} block={block} />);
}

function OneBlock({ block }: { block: Block }) {
  switch (block.is) {
    case "paragraph":
      return (
        <p>
          <Spans of={block.of} />
        </p>
      );
    case "heading":
      return (
        <h4>
          <Spans of={block.of} />
        </h4>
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
        <pre>
          <code>{block.text}</code>
        </pre>
      );
    case "table":
      return (
        <table>
          <tbody>
            {block.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}>
                    <Spans of={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
    case "line":
      return <hr />;
  }
}

function OneItem({ item }: { item: Item }) {
  const [first, ...rest] = item.of;
  return (
    <li>
      {first?.is === "paragraph" ? <Spans of={first.of} /> : first && <OneBlock block={first} />}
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
