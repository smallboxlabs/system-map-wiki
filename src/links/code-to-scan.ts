// A link as a code that the camera of a phone reads: a QR code (ISO/IEC 18004), for bytes, and with the middle one of the usual levels of repair, so a seventh of
// it can be covered or dirty. It is worked out here. So nobody else has to draw one, and the link goes nowhere.

/** For each size: all bytes that stand in it, in how many blocks, how many bytes of each block only repair the others, and where the middles of its small squares are. */
const SIZES: [all: number, blocks: number, repair: number, middles: number[]][] = [
  [26, 1, 10, []], [44, 1, 16, [6, 18]], [70, 1, 26, [6, 22]], [100, 2, 18, [6, 26]], [134, 2, 24, [6, 30]],
  [172, 4, 16, [6, 34]], [196, 4, 18, [6, 22, 38]], [242, 4, 22, [6, 24, 42]], [292, 5, 22, [6, 26, 46]], [346, 5, 26, [6, 28, 50]],
];
const BYTES = 0b0100; // the mark in front that says what the code holds
const [EMPTY, ONE_MORE] = [0xec, 0x11]; // they fill what is left over, one after the other

/** The squares of a code, row by row. True is a dark one. */
export type Squares = boolean[][];

const bitsOf = (value: number, howMany: number): number[] => Array.from({ length: howMany }, (_, i) => (value >>> (howMany - 1 - i)) & 1);
/** The rest that is left when a value is divided like this. With it whoever reads the code sees whether the value is right. */
function withItsRest(value: number, by: number, length: number): number {
  let rest = value;
  for (let i = 0; i < length; i++) rest = (rest << 1) ^ ((rest >>> (length - 1)) * by);
  return (value << length) | rest;
}

/* ---------- the bytes ---------- */

/** Bytes are multiplied like this in the code (GF(2^8)). */
function times(a: number, b: number): number {
  let its = 0;
  for (let i = 7; i >= 0; i--) its = (its << 1) ^ ((its >>> 7) * 0x11d) ^ (((b >>> i) & 1) * a);
  return its;
}
/** What each block gets for its repair (Reed-Solomon). */
function repairs(data: readonly number[], howMany: number): number[] {
  let [by, root]: [number[], number] = [[...Array<number>(howMany - 1).fill(0), 1], 1];
  for (let i = 0; i < howMany; i++) {
    by = by.map((one, j) => times(one, root) ^ (by[j + 1] ?? 0));
    root = times(root, 2);
  }
  let rest = Array<number>(howMany).fill(0);
  for (const byte of data) {
    const first = byte ^ rest[0]!;
    rest = [...rest.slice(1), 0].map((one, i) => one ^ times(by[i]!, first));
  }
  return rest;
}

/** All bytes in the order in which they stand in the code: the first of each block, then the second of each. */
function allBytes(text: Uint8Array, version: number): number[] {
  const [all, blocks, repair] = SIZES[version - 1]!;
  const room = all - blocks * repair;
  const bits = [...bitsOf(BYTES, 4), ...bitsOf(text.length, version < 10 ? 8 : 16), ...[...text].flatMap((byte) => bitsOf(byte, 8)), 0, 0, 0, 0].slice(0, room * 8);
  while (bits.length % 8) bits.push(0);
  const data = Array.from({ length: bits.length / 8 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((byte, bit) => byte * 2 + bit, 0));
  for (let next = EMPTY; data.length < room; next = next === EMPTY ? ONE_MORE : EMPTY) data.push(next);
  const [short, shorter] = [Math.floor(room / blocks), blocks - (room % blocks)]; // the last blocks can have one byte more
  const parts = Array.from({ length: blocks }, (_, i) => data.slice(i * short + Math.max(0, i - shorter), (i + 1) * short + Math.max(0, i + 1 - shorter)));
  const inTurn = (them: number[][]) => Array.from({ length: Math.max(...them.map((one) => one.length)) }, (_, i) => them.flatMap((one) => one[i] ?? [])).flat();
  return [...inTurn(parts), ...inTurn(parts.map((one) => repairs(one, repair)))];
}

/* ---------- the squares ---------- */

/** With these a code gets no large areas of one colour. Whichever is used stands in the code. */
const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** Everything in the code that is the same for every text: the three large squares at the corners, the small ones, and the lines between them. Null is where the bytes go. */
function frame(version: number, mask: number): (boolean | null)[][] {
  const size = version * 4 + 17;
  const its = Array.from({ length: size }, () => Array<boolean | null>(size).fill(null));
  const put = (x: number, y: number, isDark: boolean) => void (x >= 0 && y >= 0 && x < size && y < size && (its[y]![x] = isDark));
  const square = (x: number, y: number, half: number, isDark: (ring: number) => boolean) => {
    for (let dy = -half; dy <= half; dy++) for (let dx = -half; dx <= half; dx++) put(x + dx, y + dy, isDark(Math.max(Math.abs(dx), Math.abs(dy))));
  };
  for (let i = 0; i < size; i++) (put(6, i, i % 2 === 0), put(i, 6, i % 2 === 0));
  for (const [x, y] of [[3, 3], [size - 4, 3], [3, size - 4]] as const) square(x, y, 4, (ring) => ring !== 2 && ring !== 4);
  const middles = SIZES[version - 1]![3];
  const last = middles.at(-1);
  for (const x of middles) for (const y of middles) if (!((x === 6 && y === 6) || (x === 6 && y === last) || (x === last && y === 6))) square(x, y, 2, (ring) => ring !== 1);

  const format = withItsRest(mask, 0x537, 10) ^ 0x5412; // the middle level of repair is 00, and stands in front of the mask
  const bit = (value: number, i: number) => ((value >>> i) & 1) === 1;
  for (let i = 0; i < 15; i++) {
    const isDark = bit(format, i);
    put(8, i < 6 ? i : i < 8 ? i + 1 : size - 15 + i, isDark);
    put(i < 8 ? size - 1 - i : i === 8 ? 7 : 14 - i, 8, isDark);
  }
  put(8, size - 8, true);
  const itsNumber = withItsRest(version, 0x1f25, 12);
  for (let i = 0; version >= 7 && i < 18; i++) {
    const [a, b] = [size - 11 + (i % 3), Math.floor(i / 3)];
    (put(a, b, bit(itsNumber, i)), put(b, a, bit(itsNumber, i)));
  }
  return its;
}

/** The bytes go up and down in columns that are two squares wide, from the right to the left. */
function withBytes(version: number, mask: number, bits: readonly number[]): Squares {
  const its = frame(version, mask);
  const size = its.length;
  let next = 0;
  for (let right = size - 1; right > 0; right -= right === 8 ? 3 : 2) { // the line down the left side has a column of its own
    const goesUp = ((right > 6 ? right : right + 1) & 2) === ((size - 1) & 2);
    for (let i = 0; i < size; i++)
      for (const x of [right, right - 1]) {
        const y = goesUp ? size - 1 - i : i;
        if (its[y]![x] === null) its[y]![x] = (bits[next++] ?? 0) === 1 !== MASKS[mask]!(x, y);
      }
  }
  return its as Squares;
}

/** How hard it would be to read: long lines and areas of one colour, something that looks like a corner, and much more of the one colour than of the other. */
function howHard(its: Squares): number {
  const [rows, size] = [its.map((row) => row.map(Number).join("")), its.length];
  const columns = its.map((_, x) => its.map((row) => Number(row[x])).join(""));
  let hard = 0;
  for (const line of [...rows, ...columns]) {
    for (const [run] of line.matchAll(/0{5,}|1{5,}/g)) hard += run.length - 2;
    hard += 40 * [...line.matchAll(/(?=10111010000|00001011101)/g)].length;
  }
  for (let y = 1; y < size; y++) for (let x = 1; x < size; x++) if (its[y]![x] === its[y - 1]![x] && its[y]![x] === its[y]![x - 1] && its[y]![x] === its[y - 1]![x - 1]) hard += 3;
  const dark = its.flat().filter(Boolean).length / size ** 2;
  return hard + 10 * Math.floor(Math.abs(dark - 0.5) * 20);
}

/** The code for this text, in the smallest size that has room for it. Around it four squares stay light. */
export function codeToScan(text: string): Squares {
  const bytes = new TextEncoder().encode(text);
  const version = 1 + SIZES.findIndex(([all, blocks, repair], i) => bytes.length <= all - blocks * repair - (i < 9 ? 2 : 3));
  if (!version) throw new Error("This is too long for a code to scan.");
  const bits = allBytes(bytes, version).flatMap((byte) => bitsOf(byte, 8));
  return MASKS.map((_, mask) => withBytes(version, mask, bits)).reduce((best, one) => (howHard(one) < howHard(best) ? one : best));
}
