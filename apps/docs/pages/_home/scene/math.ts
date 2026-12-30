export const clamp = (value: number, low = 0, high = 1) =>
  Math.min(high, Math.max(low, value));

export const mix = (from: number, to: number, amount: number) =>
  from + (to - from) * amount;

export const smooth = (from: number, to: number, value: number) => {
  const amount = clamp((value - from) / (to - from));
  return amount * amount * (3 - 2 * amount);
};

type Key<T> = readonly [progress: number, value: T];

const segment = <T>(list: readonly Key<T>[], progress: number) => {
  let index = 0;
  while (index < list.length - 2 && progress > list[index + 1][0]) index++;
  const [from, a] = list[index];
  const [to, b] = list[index + 1];
  return { a, b, amount: smooth(from, to, progress) };
};

/** Reads a number from `[progress, value]` keys, eased between them. */
export const track = (list: readonly Key<number>[], progress: number) => {
  const { a, b, amount } = segment(list, progress);
  return mix(a, b, amount);
};

export type Point = readonly [x: number, y: number, z: number];

/** The same as `track`, for points in space. */
export const path = (list: readonly Key<Point>[], progress: number): Point => {
  const { a, b, amount } = segment(list, progress);
  return [
    mix(a[0], b[0], amount),
    mix(a[1], b[1], amount),
    mix(a[2], b[2], amount),
  ];
};
