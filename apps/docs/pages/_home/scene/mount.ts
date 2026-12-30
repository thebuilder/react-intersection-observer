import { observe } from "react-intersection-observer";
import { clamp } from "./math";
import { hasWebGL } from "./support";
import type { Mode, Pictures, World } from "./world";

/** Seconds without scrolling before the camera settles and drawing stops. */
const SETTLE_AFTER = 1.5;
/** Share of each beat's scroll distance during which the scene holds still. */
const HOLD = 0.12;
/** The most pixels to draw, whatever the size and density of the screen. */
const MOST_PIXELS = 3_000_000;
/** Seconds per frame above which fewer pixels are tried, and motion is dropped. */
const LONG_FRAME = 0.024;
const TOO_LONG = 1 / 24;

const root = document.documentElement;
const currentMode = (): Mode =>
  root.dataset.theme === "dark" ? "dark" : "light";

const loadPicture = async (name: string) => {
  const image = new Image();
  image.src = `/landscapes/${name}.svg`;
  await image.decode();
  return image;
};

const idle = () =>
  new Promise<void>((resolve) => {
    if ("requestIdleCallback" in window) {
      requestIdleCallback(() => resolve(), { timeout: 1500 });
    } else setTimeout(resolve, 200);
  });

/**
 * Runs the scroll scene for `[data-story]`. The page works without it: until
 * the first frame is ready, and for good if WebGL fails, the headings and the
 * code are ordinary HTML.
 */
export function mountStory(story: HTMLElement) {
  const abort = new AbortController();
  const { signal } = abort;
  const beats = [...story.querySelectorAll<HTMLElement>("[data-beat]")];
  const copies = beats.map(
    (beat) => beat.querySelector<HTMLElement>("[data-copy]") ?? beat,
  );
  const blocks = [...story.querySelectorAll<HTMLElement>("[data-copy] pre")];
  const holder = story.querySelector<HTMLElement>("[data-canvas]");
  if (!holder || beats.length === 0) return () => {};

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const hand = { x: 0, y: 0, toX: 0, toY: 0 };
  let library: typeof import("./world") | undefined;
  let pictures: Pictures | undefined;
  let world: World | undefined;
  /** The canvas in use, or the one being built. */
  let current: HTMLCanvasElement | undefined;
  let painted: Mode = "dark";
  let building = false;
  let losses = 0;
  let frame = 0;
  let last = 0;
  let clock = 0;
  let quiet = 0;
  let amplitude = 1;
  let shown = -1;
  let lead = -1;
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
    const stops = library?.stops ?? [0];
    const beat = Math.min(stops.length - 2, Math.floor(at));
    const along = clamp((at - beat - HOLD) / (1 - HOLD * 2));
    return stops[beat] + (stops[beat + 1] - stops[beat]) * along;
  };

  const placeCopies = (at: number) => {
    // The scene has begun to scroll away, and the header needs its own surface.
    story.toggleAttribute(
      "data-leaving",
      story.getBoundingClientRect().bottom < innerHeight,
    );
    copies.forEach((copy, index) => {
      // Gone before the next lines come up from below, and the last one only
      // there once the posts have cleared its place.
      const opacity =
        index === copies.length - 1
          ? clamp((at - index + 0.18) / 0.12)
          : clamp(
              at > index
                ? 1 - (at - index - 0.12) / 0.12
                : 1 - (index - at - 0.2) / 0.16,
            );
      copy.style.opacity = opacity.toFixed(3);
      copy.style.pointerEvents = opacity > 0.5 ? "" : "none";
    });
  };

  /*
   * Draws fewer pixels when frames run long. If that doesn't help, something
   * else sets the rate, such as a phone saving power, so the pixels come back.
   */
  const pace = {
    capped: false,
    frames: [] as number[],
    scale: 1,
    slow: 0,
    stopped: false,
    tried: 0,
    /** The first second is the page still loading. */
    wait: 1,
  };
  const setScale = (scale: number) => {
    pace.scale = scale;
    sized = false;
  };
  const keepPace = (delta: number) => {
    if (pace.wait > 0) {
      pace.wait -= delta;
      return;
    }
    pace.frames.push(delta);
    if (pace.frames.length < 20) return;
    const median = pace.frames.sort((a, b) => a - b)[10];
    pace.frames = [];
    if (pace.tried && median > pace.tried * 0.85) {
      pace.capped = true;
      setScale(1);
    } else if (median > LONG_FRAME && !pace.capped && pace.scale > 0.5) {
      pace.tried = median;
      setScale(pace.scale - 0.25);
      return;
    }
    pace.tried = 0;
    pace.slow = median > TOO_LONG ? pace.slow + 1 : 0;
    pace.stopped = pace.slow > 1;
  };

  const ratio = (width: number, height: number) => {
    const most = Math.sqrt(MOST_PIXELS / (width * height));
    const best = Math.min(devicePixelRatio, 2, most);
    return Math.max(Math.min(best, 1), best * pace.scale);
  };

  const draw = (now: number) => {
    frame = 0;
    if (!world || !library || !onScreen) return;
    const delta = clamp((now - last) / 1000, 0, 0.1);
    const running = last > 0;
    last = now;
    if (!sized) {
      // Resizing clears the canvas, so it is only done right before drawing.
      const { clientWidth, clientHeight } = holder;
      world.resize(clientWidth, clientHeight, ratio(clientWidth, clientHeight));
      sized = true;
      dirty = true;
    }
    if (painted !== currentMode()) {
      painted = currentMode();
      world.setMode(painted);
      dirty = true;
    }
    const at = position();
    placeCopies(at);

    const still = reduced.matches || pace.stopped;
    const to = still ? library.stops[Math.round(at)] : toProgress(at);
    const follow = shown < 0 || still ? 1 : 1 - Math.exp(-delta * 9);
    const next = shown < 0 ? to : shown + (to - shown) * follow;
    const moving = Math.abs(to - next) > 0.00005;

    quiet = moving ? 0 : quiet + delta;
    const settled = quiet > SETTLE_AFTER;
    amplitude +=
      ((settled ? 0 : 1) - amplitude) * Math.min(1, delta * (settled ? 3 : 1));
    const reaching =
      Math.abs(hand.toX - hand.x) + Math.abs(hand.toY - hand.y) > 0.01;
    const alive = !still && (!settled || amplitude > 0.01 || reaching);
    if (alive) clock += delta;

    hand.x += (hand.toX - hand.x) * Math.min(1, delta * 4);
    hand.y += (hand.toY - hand.y) * Math.min(1, delta * 4);
    const lean = still ? { x: 0, y: 0 } : hand;
    const drift = still
      ? ([0.12, 0.07] as const)
      : ([
          Math.sin(clock * 0.23) * 0.16 * amplitude,
          Math.cos(clock * 0.19) * 0.1 * amplitude,
        ] as const);

    if (alive || moving || dirty || next !== shown) {
      world.render(next, drift, lean);
      shown = next;
      dirty = false;
      if (innerWidth >= 768 && Math.abs(world.lead - lead) > 0.5) {
        lead = world.lead;
        const left = beats[0].getBoundingClientRect().left;
        const shift = `${clamp(lead - left, 20, 160).toFixed(1)}px`;
        for (const copy of copies) copy.style.setProperty("--lead", shift);
      }
      if (running && alive) keepPace(delta);
    }
    if (alive || moving || !sized) frame = requestAnimationFrame(draw);
    else last = 0;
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

  /** Goes back to the plain page, and keeps the reader's place in it. */
  const giveUp = () => {
    if (signal.aborted) return;
    const at = position();
    const after = document.querySelector(".details");
    const before = after?.getBoundingClientRect().top ?? 0;
    const past = before < innerHeight / 2;
    dispose();
    delete story.dataset.scene;
    story.removeAttribute("data-leaving");
    for (const copy of copies) copy.removeAttribute("style");
    for (const block of blocks) block.tabIndex = 0;
    if (after && past) {
      scrollBy({
        top: after.getBoundingClientRect().top - before,
        behavior: "instant",
      });
    } else if (at > 0.5) {
      copies[Math.round(at)].scrollIntoView({ behavior: "instant" });
    }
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
    if (!library && !hasWebGL()) {
      giveUp();
      return;
    }
    building = true;
    const canvas = document.createElement("canvas");
    current = canvas;
    canvas.addEventListener(
      "webglcontextlost",
      () => {
        if (current !== canvas) return;
        // Phones take contexts back from pages in the background. Start again,
        // unless it keeps happening.
        if (++losses > 2) {
          giveUp();
          return;
        }
        story.dataset.scene = "loading";
        drop();
        void build();
      },
      { signal },
    );
    try {
      // Only the web font. The list goes on to fonts that may not be installed,
      // and loading one of those fails.
      const [family] = getComputedStyle(root)
        .getPropertyValue("--blume-font-mono")
        .split(",");
      const [module, coast, alps, dunes, forest] = await Promise.all([
        library ?? import("./world"),
        ...(pictures
          ? [pictures.coast, pictures.alps, pictures.dunes, pictures.forest]
          : ["coast", "alps", "dunes", "forest"].map(loadPicture)),
        document.fonts.load(`500 20px ${family}`),
        document.fonts.load(`700 20px ${family}`),
      ]);
      library = module;
      pictures ??= { coast, alps, dunes, forest } as Pictures;
      if (signal.aborted || !onScreen) return;

      const mode = currentMode();
      const next = await module.createWorld({
        canvas,
        font: `${family}, monospace`,
        mode,
        pictures,
        tall: module.isTall(holder.clientWidth, holder.clientHeight),
      });
      if (current !== canvas) {
        next.dispose();
        return;
      }
      world?.dispose();
      world = next;
      painted = mode;
      holder.replaceChildren(canvas);
      for (const block of blocks) block.removeAttribute("tabindex");
      shown = -1;
      last = 0;
      sized = false;
      pace.wait = 1;
      drawNow();
      story.dataset.scene = "on";
    } catch (error) {
      if (current === canvas) {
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
    if (!world || !library || !onScreen) return;
    const { clientWidth, clientHeight } = holder;
    // Text set much larger than usual needs the space that the code takes.
    if (copies.some((copy) => copy.offsetHeight > clientHeight + 1)) {
      giveUp();
      return;
    }
    if (library.isTall(clientWidth, clientHeight) !== world.tall) {
      void build();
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
  reduced.addEventListener(
    "change",
    () => {
      dirty = true;
      wake();
    },
    { signal },
  );
  story.addEventListener("story:leave", giveUp, { signal });
  // Tabbing to a link brings its beat to rest, so it is never out of sight.
  story.addEventListener(
    "focusin",
    ({ target }) => {
      if (!(target instanceof Element && target.matches(":focus-visible")))
        return;
      const index = copies.findIndex((copy) => copy.contains(target));
      if (index < 0 || Math.abs(position() - index) < 0.1) return;
      const top = scrollY + story.getBoundingClientRect().top;
      scrollTo({
        top: top + index * beats[0].offsetHeight,
        behavior: "instant",
      });
    },
    { signal },
  );

  // The scene only loads, and only draws, while the story is in view.
  const unobserve = observe(story, (inView) => {
    onScreen = inView;
    story.toggleAttribute("data-covered", !inView);
    if (!inView) return;
    last = 0;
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
  return dispose;
}
