// In which order the boxes stand under each other in a narrow window.

type Box = { id: string; inside: boolean; at: readonly [number, number] | null };
type Pair = { from: string; to: string; nth: number | null };

// what makes one order worse than another one
const PAST = 10; // an arrow has to go past a box, and past two of them it is almost three times as bad
const UP = 3; // an arrow goes up, against the way people read
const PLACED = 2; // somebody has placed two boxes the other way round
const BACK = 1; // the next step of the story stands further up
const ROW = 15; // boxes whose places are this near to each other in height stand beside each other

/** Orders for these boxes, the best first. What is outside stands above or below everything that is inside. */
export function orders(boxes: readonly Box[], pairs: readonly Pair[]): string[][] {
  const isInside = new Map(boxes.map((b) => [b.id, b.inside]));
  const told = pairs.filter((p) => p.nth !== null).sort((a, b) => a.nth! - b.nth!);
  const read = boxes.flatMap(({ id, inside, at }) => (at ? [{ id, inside, row: Math.round(at[1] / ROW), x: at[0] }] : [])).sort((a, b) => a.row - b.row || a.x - b.x);
  const placed = read.flatMap((a, i) => read.slice(i + 1).filter((b) => a.inside === b.inside).map((b) => [a.id, b.id] as const));

  const costs = (order: readonly string[]): number => {
    const at = new Map(order.map((id, i) => [id, i]));
    const first = order.findIndex((id) => isInside.get(id));
    const [upper, lower] = first < 0 ? [order.length, order.length] : [first - 0.5, order.findLastIndex((id) => isInside.get(id)) + 0.5];
    const row = (id: string, other: string) => at.get(id) ?? ((at.get(other) ?? 0) * 2 <= upper + lower ? upper : lower); // the open part itself: the nearer edge of its frame
    let sum = 0;
    for (const { from, to } of pairs) {
      const [a, b] = [row(from, to), row(to, from)];
      sum += Math.max(0, Math.abs(a - b) - 1) ** 1.5 * PAST + (b < a ? UP : 0);
    }
    for (const [a, b] of placed) if (at.get(a)! > at.get(b)!) sum += PLACED;
    for (const [i, p] of told.entries()) if (i && row(p.from, p.to) < row(told[i - 1]!.from, told[i - 1]!.to)) sum += BACK;
    return sum;
  };
  const isWhole = (order: readonly string[]) => !/io+i/.test(order.map((id) => (isInside.get(id) ? "i" : "o")).join(""));

  const found = new Map<string, { order: string[]; sum: number }>();
  const look = (order: string[]) => {
    const key = order.join("\n");
    if (!found.has(key)) found.set(key, { order, sum: costs(order) });
    return found.get(key)!;
  };
  const [inside, outside] = [true, false].map((side) => boxes.filter((b) => b.inside === side).map((b) => b.id)) as [string[], string[]];
  // from a few beginnings, one box after the other goes where it costs least
  for (let begin = 0; begin < Math.min(6, Math.max(1, inside.length)); begin++) {
    let best = look([...outside, ...inside.slice(begin), ...inside.slice(0, begin)]);
    for (let isBetter = true; isBetter; ) {
      isBetter = false;
      for (const id of [...best.order])
        for (let to = 0; to < boxes.length; to++) {
          const others = best.order.filter((o) => o !== id);
          const order = [...others.slice(0, to), id, ...others.slice(to)];
          if (!isWhole(order) || look(order).sum >= best.sum) continue;
          [best, isBetter] = [look(order), true];
        }
    }
  }
  return [...found].sort(([a, x], [b, y]) => x.sum - y.sum || (a < b ? -1 : 1)).map(([, { order }]) => order);
}
