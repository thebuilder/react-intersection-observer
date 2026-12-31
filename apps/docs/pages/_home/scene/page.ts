import { clamp, smooth, track } from "./math";

/**
 * The page in the scene, and the rules for what is in view on it. These are the
 * library's own rules, worked out for blocks on a sheet.
 */
export const ROW = 1.7;
export const HEIGHT = 1.32;
const FRAME = { width: 4.5, height: 3 };
/** Share of a block that has to be inside the frame. */
const THRESHOLD = 0.5;

export interface Block {
  x: number;
  /** Down the page from the first block. */
  y: number;
  width: number;
  /** Which colour it wakes up in. */
  colour: number;
  /** One of the many in the last beat, which grows in at the side. */
  crowd: boolean;
  /** Stays awake once it has been in view. */
  once: boolean;
}

/** The rows at which each beat comes to rest. */
const RESTS = [0, 3, 7, 11, 18] as const;
const ROWS = 30;
const CROWD = { from: 8, to: ROWS, columns: 7 };
/** Blocks in a row: where they are, and how wide. */
const PATTERNS = [
  [[0, 3.1]],
  [
    [-0.85, 1.4],
    [0.85, 1.4],
  ],
  [
    [-1.05, 1],
    [0.55, 2],
  ],
  [
    [-0.55, 2],
    [1.05, 1],
  ],
] as const;
export const WIDTHS = [1, 1.4, 2, 3.1] as const;

export const blocks: readonly Block[] = Array.from(
  { length: ROWS },
  (_, row) => {
    const main =
      row === 0
        ? ([[0, 1.4]] as const)
        : PATTERNS[(row * 5 + (row >> 2)) % PATTERNS.length];
    const line: Block[] = main.map(([x, width], index) => ({
      x,
      y: row * ROW,
      width,
      colour: row === 0 ? 0 : row * 2 + index * 3,
      crowd: false,
      once: row > RESTS[1] + 1 && row <= RESTS[3] + 2,
    }));
    if (row < CROWD.from) return line;
    for (let column = 2; column < CROWD.columns; column++) {
      for (const side of [-1, 1]) {
        line.push({
          x: (2.6 + (column - 2) * ROW) * side,
          y: row * ROW,
          width: 1.4,
          colour: row * 3 + column * 5 + (side > 0 ? 2 : 0),
          crowd: true,
          once: false,
        });
      }
    }
    return line;
  },
).flat();

/** What the page and the frame look like at a place in the story, in beats. */
export const stateAt = (at: number) => {
  const end = smooth(3.15, 3.9, at);
  return {
    /** How far the page has been scrolled. */
    scroll: track(
      RESTS.map((row, beat) => [beat, row * ROW] as const),
      at,
    ),
    /** How far `rootMargin` reaches past the frame. */
    margin: ROW * smooth(1.35, 1.75, at) * (1 - smooth(2.2, 2.6, at)),
    width: FRAME.width + end * 6.4,
    height: FRAME.height + end * 2.1,
    /** How much of the crowd is there. */
    crowd: end,
  };
};
export type State = ReturnType<typeof stateAt>;

export const isInView = (
  block: Block,
  { scroll, height, margin, crowd, width }: State,
) => {
  if (block.crowd && (crowd < 0.6 || Math.abs(block.x) > width / 2))
    return false;
  const y = scroll - block.y;
  const edge = height / 2 + margin;
  const top = Math.min(y + HEIGHT / 2, edge);
  const bottom = Math.max(y - HEIGHT / 2, -edge);
  if (block.once && y > 0 && crowd < 0.3) return true;
  return clamp((top - bottom) / HEIGHT) >= THRESHOLD;
};

/** How many blocks `useOnInView` has reported by now. */
export const countRecorded = (scroll: number) => {
  const reached = scroll + FRAME.height / 2;
  return blocks.filter(
    ({ crowd, y }) => !crowd && y > (RESTS[2] + 2.5) * ROW && y <= reached,
  ).length;
};
