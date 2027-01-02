// Where the keyboard goes, and what comes into sight with it. Every browser does that by itself, and each in its own way: Safari moves only a moment
// later, and draws a frame around whatever a finger has opened. So it is done here, the same for all.

type Place = HTMLElement | SVGElement;

let isTheKeyboard = false; // what somebody used last: the keyboard, or a mouse or a finger
addEventListener("keydown", () => (isTheKeyboard = true), true);
addEventListener("pointerdown", () => (isTheKeyboard = false), true);

/** The keyboard goes there, and nothing moves. Whoever uses it sees a frame around the place, and nobody else does. */
export const keyboardTo = (place: Place | null) => place?.focus({ preventScroll: true, focusVisible: isTheKeyboard });

const EDGE = 14;
/** All of these come into sight in the picture, when it has room for them, and otherwise their middle. It moves to the side by itself, and up and down with its place. */
export function showAll(places: readonly Element[]) {
  if (!places.length) return;
  const all = places.map((its) => its.getBoundingClientRect());
  const way = (room: Element, from: "left" | "top", to: "right" | "bottom") => {
    const around = room.getBoundingClientRect();
    const [begin, end] = [Math.min(...all.map((its) => its[from])) - EDGE, Math.max(...all.map((its) => its[to])) + EDGE];
    if (end - begin > around[to] - around[from]) return (begin + end - around[from] - around[to]) / 2;
    return Math.min(0, begin - around[from]) + Math.max(0, end - around[to]);
  };
  const [picture, left] = [places[0]!.closest(".picture"), places[0]!.closest(".left")];
  picture?.scrollBy({ left: way(picture, "left", "right") });
  left?.scrollBy({ top: way(left, "top", "bottom") });
}

/** The keyboard goes there, and the place comes into sight: in the middle when nobody could see any of it, and from its first word when there is more of it than room. */
export function comeTo(place: Place) {
  keyboardTo(place);
  const [its, around] = [place.getBoundingClientRect(), (place.closest("article, .left") ?? document.documentElement).getBoundingClientRect()];
  const isOutOfSight = its.bottom <= around.top || its.top >= around.bottom;
  place.scrollIntoView({ block: its.height > around.height ? "start" : isOutOfSight ? "center" : "nearest", inline: "nearest" });
}
