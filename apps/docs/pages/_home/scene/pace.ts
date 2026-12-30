/** Seconds per frame above which fewer pixels are tried, and motion is dropped. */
const LONG_FRAME = 0.024;
const TOO_LONG = 1 / 24;
const SAMPLES = 20;

/**
 * Draws fewer pixels when frames run long. If a step doesn't help, something
 * else sets the rate, such as a phone saving power, and it is taken back. If
 * frames are still far too long after that, `stopped` turns on.
 *
 * `ratio` gives the pixel ratio at a scale; `onScale` hears of every change.
 */
export function createPace(
  ratio: (scale: number) => number,
  onScale: () => void,
) {
  let frames: number[] = [];
  let capped = false;
  let slow = 0;
  /** The time per frame before the step being tried, and the scale it was at. */
  let tried = 0;
  let from = 1;
  // The first second is left out: the page is busy.
  let wait = 1;

  const pace = {
    scale: 1,
    stopped: false,
    /** Starts measuring again. */
    reset() {
      if (tried) setScale(from);
      frames = [];
      capped = false;
      slow = 0;
      tried = 0;
      wait = 1;
      pace.stopped = false;
    },
    add(seconds: number) {
      if (wait > 0) {
        wait -= seconds;
        return;
      }
      frames.push(seconds);
      if (frames.length < SAMPLES) return;
      const median = frames.sort((a, b) => a - b)[SAMPLES / 2];
      frames = [];
      if (tried && median > tried * 0.85) {
        capped = true;
        setScale(from);
      } else if (median > LONG_FRAME && !capped) {
        const lower = [0.75, 0.5].find(
          (scale) =>
            scale < pace.scale && ratio(scale) < ratio(pace.scale) - 0.05,
        );
        if (lower) {
          tried = median;
          from = pace.scale;
          setScale(lower);
          return;
        }
      }
      tried = 0;
      slow = median > TOO_LONG ? slow + 1 : 0;
      pace.stopped = slow > 2;
    },
  };
  const setScale = (scale: number) => {
    pace.scale = scale;
    onScale();
  };
  return pace;
}
