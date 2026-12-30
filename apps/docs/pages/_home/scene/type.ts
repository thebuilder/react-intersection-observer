import type { Palette } from "../../../theme/palette";
import type { Line, Token } from "./file";

/** World units: one character of code is this wide. */
export const COLUMN = 0.2;
/** Headings are set this much larger than code. */
const HEADING = 1.5;
const LEADING = 0.5;
/** Texture row height, in characters. Leaves room for shadows to blur into. */
const ROW = 2.24;
/** Clear space at each side of a strip in the texture, in characters. */
const PAD = 0.7;

/**
 * One printed line, or one lifted part of a line, as a rectangle cut from a
 * shared texture.
 */
export interface Strip {
  beat: number;
  /** Where the middle of the line sits, down the length of the file. */
  y: number;
  kind: "line" | "heading" | "+" | "-" | "v";
  tokens: readonly Token[];
  /** Column of the first character, and how many columns the strip covers. */
  first: number;
  columns: number;
  /** Length of the whole line, which is what the caret runs along. */
  length: number;
  /** Middle of the visible characters, in world units from the line's start. */
  middle: number;
  /** World size of one character. */
  character: number;
  /** Rectangle in the texture, in pixels. */
  cut: { x: number; y: number; width: number; height: number };
}

export interface Beat {
  top: number;
  bottom: number;
  middle: number;
}

const isLifted = (kind: Token[0]): kind is "+" | "-" | "v" =>
  kind === "+" || kind === "-" || kind === "v";

const textLength = (tokens: readonly Token[]) =>
  tokens.reduce((total, [, text]) => total + text.length, 0);

/** Sets the file: gives every line a place on the surface. */
export function typeset(text: readonly (readonly Line[])[], tall: boolean) {
  const strips: Omit<Strip, "cut">[] = [];
  const beats: Beat[] = [];
  let y = 0;

  text.forEach((lines, beat) => {
    const top = y;
    for (const line of lines) {
      if (line === "") {
        y += LEADING * 0.4;
        continue;
      }
      const heading = typeof line === "string";
      const tokens: readonly Token[] = heading ? [["t", line]] : line;
      const height = heading ? LEADING * 1.42 : LEADING;
      const character = heading ? COLUMN * HEADING : COLUMN;
      const length = textLength(tokens);
      const shared = { beat, y: y + height / 2, length, character };

      strips.push({
        ...shared,
        kind: heading ? "heading" : "line",
        // Lifted parts are strips of their own, so leave a gap for them here.
        tokens: tokens.map(([kind, value]) =>
          isLifted(kind)
            ? (["t", " ".repeat(value.length)] as const)
            : ([kind, value] as const),
        ),
        first: 0,
        columns: length + 1,
        middle: 0,
      });

      let column = 0;
      for (const [kind, value] of tokens) {
        if (isLifted(kind)) {
          const word = value.trimStart();
          const first = column + value.length - word.length;
          strips.push({
            ...shared,
            kind,
            tokens: [[kind, word]],
            first,
            columns: word.length,
            middle: (first + word.length / 2) * character,
          });
        }
        column += value.length;
      }
      y += height;
    }
    beats.push({ top, bottom: y, middle: (top + y) / 2 });
    if (beat === 3) y += tall ? 5 : 3.6;
    else y += tall ? 3.4 : 2.3;
  });

  return { strips, beats };
}

/** Packs the strips into rows of one texture, tallest use of the width first. */
export function pack(strips: readonly Omit<Strip, "cut">[], pixels: number) {
  const width = Math.ceil(pixels * 44);
  const height = Math.ceil(pixels * ROW);
  const rows: number[] = [];
  const placed = strips.map((strip): Strip => {
    const needed = Math.ceil((strip.columns + PAD * 2) * pixels);
    let row = rows.findIndex((used) => used + needed <= width);
    if (row < 0) row = rows.push(0) - 1;
    const x = rows[row];
    rows[row] += needed;
    return { ...strip, cut: { x, y: row * height, width: needed, height } };
  });
  return { strips: placed, width, height: rows.length * height };
}

/** Size of a strip in the world, and where its left edge is on the line. */
export function measure(strip: Strip, pixels: number) {
  const scale = strip.character / pixels;
  return {
    left: strip.first * strip.character - PAD * strip.character,
    width: strip.cut.width * scale,
    height: strip.cut.height * scale,
    pad: PAD,
  };
}

export function printStrips(
  context: CanvasRenderingContext2D,
  strips: readonly Strip[],
  { pixels, font, palette }: { pixels: number; font: string; palette: Palette },
) {
  const { code } = palette;
  const colours: Record<Token[0], string> = {
    t: code.text,
    k: code.keyword,
    f: code.call,
    n: code.value,
    v: palette.dark ? code.call : code.value,
    "+": palette.dark ? code.call : code.value,
    "-": code.text,
  };
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
  context.textBaseline = "middle";
  for (const { kind, tokens, cut } of strips) {
    const heading = kind === "heading";
    context.font = `${heading ? 700 : 500} ${pixels / 0.6}px ${font}`;
    let column = 0;
    for (const [token, text] of tokens) {
      for (const letter of text) {
        if (letter !== " ") {
          // The comment slashes in front of a heading are quieter than its words.
          context.fillStyle =
            heading && column < 2 ? code.keyword : colours[token];
          context.fillText(
            letter,
            cut.x + (PAD + column) * pixels,
            cut.y + cut.height * 0.52,
          );
        }
        column++;
      }
    }
  }
}
