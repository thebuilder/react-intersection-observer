import { observe } from "react-intersection-observer";
import type { Mode } from "../../../theme/palette";
import { clamp, mix } from "./math";
import { createPace } from "./pace";
import { findPlace, restingAt, returnTo } from "./place";
import { hasWebGL } from "./support";
import type { Stage, World } from "./world";

/** Seconds without scrolling before the blocks hold still and drawing stops. */
const SETTLE_AFTER = 4;
/** Seconds for the page to scroll into the frame. */
const INTRO = 1.5;
/** Share of each beat's scroll distance during which the scene holds still. */
const HOLD = 0.12;
/** The most pixels to draw, whatever the size and density of the screen. */
const MOST_PIXELS = 3_000_000;

const root = document.documentElement;
const currentMode = (): Mode =>
  root.dataset.theme === "dark" ? "dark" : "light";

const idle = () =>
  new Promise<void>((resolve) => {
    if ("requestIdleCallback" in window) {
      requestIdleCallback(() => resolve(), { timeout: 1500 });
    } else setTimeout(resolve, 200);
  });

interface Mounted {
  /** Stops everything, for when the page is going away. */
  dispose(): void;
  /** Stops, and leaves the plain page. */
  leave(): void;
}

/**
 * Runs the scroll scene for `[data-story]`. The words and the code are ordinary
 * HTML that is there from the start. The scene only fills the space beside them.
 */
export function mountStory(story: HTMLElement): Mounted {
  const abort = new AbortController();
  const { signal } = abort;
  const beats = [...story.querySelectorAll<HTMLElement>("[data-beat]")];
  const copies = beats.map(
    (beat) => beat.querySelector<HTMLElement>("[data-copy]") ?? beat,
  );
  const holder = story.querySelector<HTMLElement>("[data-canvas]");
  if (!holder || beats.length === 0) return { dispose() {}, leave() {} };

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const hand = { x: 0, y: 0, toX: 0, toY: 0 };
  let world: World | undefined;
  /** The canvas in use, or the one being built. */
  let current: HTMLCanvasElement | undefined;
  let painted: Mode = "dark";
  let building = false;
  let losses = 0;
  let lostAt = 0;
  let frame = 0;
  let last = 0;
  let clock = 0;
  let quiet = 0;
  let shown = -1;
  /** From an empty stage to the scene in full. */
  let intro = 0;
  let dirty = true;
  let sized = false;
  let onScreen = false;

  /** Scroll position in beats: 0 on the first, 1 on the second, and so on. */
  const position = () =>
    clamp(
      -story.getBoundingClientRect().top / beats[0].offsetHeight,
      0,
      beats.length - 1,
    );

  const toProgress = (at: number) => {
    const beat = Math.min(beats.length - 2, Math.floor(at));
    return beat + clamp((at - beat - HOLD) / (1 - HOLD * 2));
  };

  /** The part of the canvas that no beat has words in. */
  const findStage = (): Stage => {
    const { clientWidth, clientHeight } = holder;
    const header = 64;
    story.style.removeProperty("--stage-end");
    if (getComputedStyle(copies[0]).alignContent === "center") {
      const right = Math.max(
        ...copies.map((copy) => copy.offsetLeft + copy.offsetWidth),
      );
      return {
        x: right,
        y: header,
        width: clientWidth - right,
        height: clientHeight - header,
      };
    }
    // Words stand on the bottom edge of the small viewport on a tall screen.
    const top = Math.min(
      ...copies.map((copy) =>
        copy.firstElementChild instanceof HTMLElement
          ? copy.firstElementChild.offsetTop
          : clientHeight / 2,
      ),
    );
    story.style.setProperty("--stage-end", `${top}px`);
    return { x: 0, y: header, width: clientWidth, height: top - header };
  };

  const placeCopies = (at: number) => {
    // The page below has come up to the header, which needs its own surface.
    story.toggleAttribute(
      "data-leaving",
      story.getBoundingClientRect().bottom < 72,
    );
    copies.forEach((copy, index) => {
      // Gone before the next words come up from below.
      const opacity = clamp(
        at > index && index < copies.length - 1
          ? 1 - (at - index - 0.3) / 0.14
          : 1 - (index - at - 0.16) / 0.16,
      );
      copy.style.opacity = opacity.toFixed(3);
      copy.style.pointerEvents = opacity > 0.5 ? "" : "none";
    });
  };

  const ratio = (scale: number) => {
    const pixels = holder.clientWidth * holder.clientHeight;
    const best = Math.min(devicePixelRatio, 2, Math.sqrt(MOST_PIXELS / pixels));
    return Math.max(Math.min(best, 1), best * scale);
  };
  const pace = createPace(ratio, () => {
    sized = false;
  });

  /** Numbers in the words that follow the scene. */
  const outlets = [...story.querySelectorAll<HTMLElement>("[data-report]")];
  const tell = (report: World["report"]) => {
    for (const outlet of outlets) {
      const value = String(
        report[outlet.dataset.report as keyof typeof report],
      );
      if (outlet.textContent !== value) outlet.textContent = value;
    }
  };

  /** Brings the canvas in line with the page around it, if that has changed. */
  const prepare = (world: World) => {
    if (!sized) {
      // Resizing clears the canvas, so it is only done right before drawing.
      const { clientWidth, clientHeight } = holder;
      world.resize(clientWidth, clientHeight, ratio(pace.scale), findStage());
      sized = true;
      dirty = true;
    }
    if (painted !== currentMode()) {
      painted = currentMode();
      world.setMode(painted);
      dirty = true;
    }
  };

  /** Turns the look towards the pointer. Returns whether it is still turning. */
  const follow = (delta: number) => {
    const share = Math.min(1, delta * 4);
    hand.x += (hand.toX - hand.x) * share;
    hand.y += (hand.toY - hand.y) * share;
    return Math.abs(hand.toX - hand.x) + Math.abs(hand.toY - hand.y) > 0.01;
  };

  /** Moves everything on towards where the reader is. Returns the new place. */
  const advance = (at: number, delta: number, still: boolean) => {
    const to = still ? Math.round(at) : toProgress(at);
    const share = shown < 0 || still ? 1 : 1 - Math.exp(-delta * 9);
    const next = mix(Math.max(shown, 0), to, share);
    intro = still || at > 0.5 ? 1 : Math.min(1, intro + delta / INTRO);
    const turning = follow(delta);
    const moving = Math.abs(to - next) > 0.0002 || turning || intro < 1;
    quiet = moving ? 0 : quiet + delta;
    return next;
  };

  const show = (world: World, at: number, delta: number, still: boolean) => {
    const busy = world.render({
      at,
      intro,
      clock,
      delta,
      look: still ? { x: 0, y: 0 } : hand,
      still,
      lively: !still && quiet < SETTLE_AFTER - 0.5,
    });
    if (busy) quiet = Math.min(quiet, SETTLE_AFTER - 1);
    shown = at;
    dirty = false;
    tell(world.report);
  };

  const draw = (now: number) => {
    frame = 0;
    if (!world || !onScreen) return;
    const delta = clamp((now - last) / 1000, 0, 0.1);
    const running = last > 0;
    prepare(world);
    const at = position();
    placeCopies(at);
    const still = reduced.matches || pace.stopped;
    const next = advance(at, delta, still);
    const alive = !still && quiet < SETTLE_AFTER;
    if (alive) clock += delta;
    if (alive || dirty || next !== shown) show(world, next, delta, still);
    if (alive && running) pace.add(delta);
    last = alive ? now : 0;
    if (alive || !sized) frame = requestAnimationFrame(draw);
  };

  const wake = () => {
    if (!frame && world && onScreen) frame = requestAnimationFrame(draw);
  };
  /** Draws before the next paint, for when the canvas has been cleared. */
  const drawNow = () => {
    cancelAnimationFrame(frame);
    draw(performance.now());
  };

  const drop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    world?.dispose();
    world = undefined;
    current = undefined;
    holder.replaceChildren();
  };

  const close = () => {
    dispose();
    delete story.dataset.scene;
    story.removeAttribute("data-leaving");
    for (const copy of copies) copy.removeAttribute("style");
  };
  /** Goes back to the plain page, and keeps the reader's place in it. */
  const leave = () => {
    if (signal.aborted) return;
    const place = findPlace();
    close();
    if (place) returnTo(place);
  };
  /** The same, without trying again when the window changes. */
  const giveUp = () => {
    story.dataset.sceneFailed = "";
    leave();
  };
  /** Text set much larger than usual needs the space that the code takes. */
  const crowded = () =>
    copies.some((copy) => copy.offsetHeight > holder.clientHeight + 1);

  /** Phones take contexts back from pages in the background. */
  const startOver = () => {
    if (performance.now() - lostAt > 60_000) losses = 0;
    lostAt = performance.now();
    if (++losses > 2) {
      giveUp();
      return;
    }
    story.dataset.scene = "loading";
    drop();
    void build();
  };

  const build = async () => {
    if (building || signal.aborted || !onScreen) return;
    if (document.hidden) {
      document.addEventListener("visibilitychange", build, {
        once: true,
        signal,
      });
      return;
    }
    building = true;
    const canvas = document.createElement("canvas");
    current = canvas;
    canvas.addEventListener(
      "webglcontextlost",
      () => {
        if (current === canvas) startOver();
      },
      { signal },
    );
    try {
      const { createWorld } = await import("./world");
      if (signal.aborted || !onScreen) return;

      const mode = currentMode();
      const next = await createWorld({
        canvas,
        mode,
      });
      if (current !== canvas) {
        next.dispose();
        return;
      }
      world?.dispose();
      world = next;
      painted = mode;
      holder.replaceChildren(canvas);
      shown = -1;
      last = 0;
      sized = false;
      pace.reset();
      drawNow();
      story.dataset.scene = "on";
    } catch (error) {
      if (current !== canvas) return;
      if (canvas.getContext("webgl2")?.isContextLost()) startOver();
      else {
        console.warn("The scroll scene could not start:", error);
        giveUp();
      }
      return;
    } finally {
      building = false;
      if (!world && current !== canvas) void build();
    }
    // The window may have turned while the scene was being built.
    fit();
  };

  const fit = () => {
    if (!world || !onScreen) return;
    if (crowded()) {
      leave();
      return;
    }
    sized = false;
    drawNow();
  };

  const themes = new MutationObserver(wake);
  themes.observe(root, { attributeFilter: ["data-theme"] });
  const sizes = new ResizeObserver(fit);
  sizes.observe(holder);

  addEventListener("scroll", wake, { passive: true, signal });
  addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse" || reduced.matches) return;
      hand.toX = (event.clientX / innerWidth) * 2 - 1;
      hand.toY = 1 - (event.clientY / innerHeight) * 2;
      wake();
    },
    { passive: true, signal },
  );
  // They don't mind being poked.
  addEventListener(
    "pointerdown",
    ({ clientX, clientY, target }) => {
      if (!world || reduced.matches) return;
      if (target instanceof Element && target.closest("a, button, pre, header"))
        return;
      const { left, top } = holder.getBoundingClientRect();
      if (!world.poke(clientX - left, clientY - top)) return;
      quiet = 0;
      wake();
    },
    { passive: true, signal },
  );
  reduced.addEventListener(
    "change",
    () => {
      dirty = true;
      wake();
    },
    { signal },
  );
  // Tabbing to a link brings its beat to rest, so it is never out of sight.
  story.addEventListener(
    "focusin",
    ({ target }) => {
      if (!(target instanceof Element && target.matches(":focus-visible")))
        return;
      const index = copies.findIndex((copy) => copy.contains(target));
      if (index < 0 || Math.abs(position() - index) < 0.1) return;
      scrollTo({ top: restingAt(story, index), behavior: "instant" });
    },
    { signal },
  );

  // The scene only loads, and only draws, while the story is in view.
  const unobserve = observe(story, (inView) => {
    onScreen = inView;
    story.toggleAttribute("data-covered", !inView);
    if (!inView) return;
    last = 0;
    pace.reset();
    if (world) fit();
    else void idle().then(build);
  });

  function dispose() {
    abort.abort();
    themes.disconnect();
    sizes.disconnect();
    unobserve();
    drop();
  }

  // Nobody has seen the scene's layout yet, so there is no place in it to keep.
  if (!hasWebGL()) story.dataset.sceneFailed = "";
  if (crowded() || !hasWebGL()) close();
  return { dispose, leave };
}
