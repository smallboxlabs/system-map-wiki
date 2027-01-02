// The edge between the map and the page beside it. Somebody can pull it, when one of the two needs more room.

import { type KeyboardEvent, type PointerEvent, useRef } from "react";
import { widthHere } from "./remembered.ts";

const [LEAST, MOST, STEP] = [300, 760, 20]; // a line of a wider page would be too long to read
const within = (width: number) => Math.round(Math.min(MOST, Math.max(LEAST, width)));
/** As long as nobody has pulled it. The same stands in style.css. */
const byItself = () => Math.round(Math.min(440, Math.max(330, window.innerWidth * 0.3)));

const SIDE = "--side";
/** The map keeps some room in every window. How much stands in style.css. */
const asSide = (width: number) => `min(${width}px, 100vw - var(--for-the-map))`;
/** For the style of everything. Null is the width that the page has by itself. */
export const withSide = (width: number | null): object | undefined => (width === null ? undefined : { [SIDE]: asSide(width) });
/** As wide as somebody has made it in this browser. */
export const itsWidth = (): number | null => {
  const width = widthHere();
  return width === null ? null : within(width);
};

const widthOfPage = (edge: HTMLElement) => edge.parentElement!.getBoundingClientRect().width;

export function Edge({ width, onWidth }: { width: number | null; onWidth: (now: number | null) => void }) {
  const began = useRef({ x: 0, width: 0, isPulled: false });
  const takes = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    began.current = { x: e.clientX, width: widthOfPage(e.currentTarget), isPulled: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  /** Meanwhile only the width is different, and nothing is drawn anew. */
  const pulls = (e: PointerEvent<HTMLElement>) => {
    const { x, width: then, isPulled } = began.current;
    if (!e.currentTarget.hasPointerCapture(e.pointerId) || (!isPulled && Math.abs(x - e.clientX) < 3)) return;
    began.current.isPulled = true;
    e.currentTarget.closest<HTMLElement>(".wiki")!.style.setProperty(SIDE, asSide(within(then + x - e.clientX)));
  };
  const letsGo = (e: PointerEvent<HTMLElement>) => began.current.isPulled && onWidth(within(widthOfPage(e.currentTarget)));
  const steps = (e: KeyboardEvent<HTMLElement>) => {
    const now = widthOfPage(e.currentTarget);
    const next = { ArrowLeft: now + STEP, ArrowRight: now - STEP, Home: LEAST, End: MOST }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    onWidth(within(next));
  };
  return (
    <div
      className="edge"
      role="separator"
      aria-orientation="vertical"
      aria-label="How wide the page is"
      aria-valuemin={LEAST}
      aria-valuemax={MOST}
      aria-valuenow={width ?? byItself()}
      title="Pull it to make the page wider. Two clicks put it back."
      tabIndex={0}
      onPointerDown={takes}
      onPointerMove={pulls}
      onLostPointerCapture={letsGo}
      onDoubleClick={() => onWidth(null)}
      onKeyDown={steps}
    />
  );
}
