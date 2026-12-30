import { observe } from "react-intersection-observer";
import { clamp } from "./math";
import type { Mode, Pictures, World } from "./world";

/** Seconds without input before the camera settles and drawing stops. */
const SETTLE_AFTER = 4;
/** Share of each beat's scroll distance during which the scene holds still. */
const HOLD = 0.12;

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
  const holder = story.querySelector<HTMLElement>("[data-canvas]");
  if (!holder || beats.length === 0) return () => {};

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const hand = { x: 0, y: 0, toX: 0, toY: 0 };
  let library: typeof import("./world") | undefined;
  let pictures: Pictures | undefined;
  let world: World | undefined;
  let building = false;
  let frame = 0;
  let last = 0;
  let clock = 0;
  let quiet = 0;
  let amplitude = 1;
  let shown = -1;
  let lead = -1;
  let dirty = true;
  let onScreen = false;
  let tooSlow = false;
  let ratio = Math.min(devicePixelRatio, 2);
  const pace = { total: 0, frames: 0 };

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
    copies.forEach((copy, index) => {
      const opacity = clamp(1 - (Math.abs(at - index) - 0.2) / 0.16);
      copy.style.opacity = opacity.toFixed(3);
      copy.style.pointerEvents = opacity > 0.5 ? "" : "none";
    });
  };

  const resize = () => {
    if (!world) return;
    world.resize(holder.clientWidth, holder.clientHeight, ratio);
    dirty = true;
  };

  /** Draws fewer pixels when frames run long, and stops animating if that is not enough. */
  const keepPace = (delta: number) => {
    pace.total += delta;
    if (++pace.frames < 45) return;
    const average = pace.total / pace.frames;
    pace.total = 0;
    pace.frames = 0;
    if (average > 0.024 && ratio > 1) {
      ratio = Math.max(1, ratio - 0.5);
      resize();
    } else if (average > 0.09) tooSlow = true;
  };

  const draw = (now: number) => {
    frame = 0;
    if (!world || !library || !onScreen) return;
    const delta = Math.min(0.1, (now - last) / 1000);
    const running = last > 0;
    last = now;
    const at = position();
    placeCopies(at);

    const still = reduced.matches || tooSlow;
    const to = still ? library.stops[Math.round(at)] : toProgress(at);
    const follow = shown < 0 || still ? 1 : 1 - Math.exp(-delta * 9);
    const next = shown < 0 ? to : shown + (to - shown) * follow;
    const moving = Math.abs(to - next) > 0.00005;

    quiet = moving || dirty ? 0 : quiet + delta;
    amplitude +=
      ((quiet > SETTLE_AFTER ? 0 : 1) - amplitude) * Math.min(1, delta * 1.2);
    const alive = !still && (amplitude > 0.01 || quiet < SETTLE_AFTER);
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
      if (Math.abs(world.lead - lead) > 0.5) {
        lead = world.lead;
        const left = copies[0].parentElement?.getBoundingClientRect().left ?? 0;
        story.style.setProperty(
          "--lead",
          `${clamp(lead - left, 20, 160).toFixed(1)}px`,
        );
      }
      if (running && alive) keepPace(delta);
    }
    if (alive || moving) frame = requestAnimationFrame(draw);
    else last = 0;
  };

  const wake = () => {
    if (!frame && world && onScreen) frame = requestAnimationFrame(draw);
  };
  const stir = () => {
    quiet = 0;
    wake();
  };

  const giveUp = () => {
    delete story.dataset.scene;
    for (const copy of copies) copy.removeAttribute("style");
    dispose();
  };

  const build = async () => {
    if (building || signal.aborted) return;
    building = true;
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
      if (signal.aborted) return;
      library = module;
      pictures ??= { coast, alps, dunes, forest } as Pictures;

      const canvas = document.createElement("canvas");
      const tall = module.isTall(holder.clientWidth, holder.clientHeight);
      const mode = currentMode();
      const next = await module.createWorld({
        canvas,
        font: `${family}, monospace`,
        mode,
        pictures,
        tall,
      });
      if (signal.aborted) {
        next.dispose();
        return;
      }
      world?.dispose();
      world = next;
      if (currentMode() !== mode) world.setMode(currentMode());
      canvas.addEventListener("webglcontextlost", giveUp, { signal });
      resize();
      holder.replaceChildren(canvas);
      shown = -1;
      last = 0;
      dirty = true;
      onScreen = true;
      draw(performance.now());
      story.dataset.scene = "on";
    } catch (error) {
      console.warn("The scroll scene could not start:", error);
      giveUp();
      return;
    } finally {
      building = false;
    }
    // The window may have turned while the scene was being built.
    fit();
  };

  const fit = () => {
    if (!world || !library) return;
    if (
      library.isTall(holder.clientWidth, holder.clientHeight) !== world.tall
    ) {
      void build();
      return;
    }
    resize();
    wake();
  };

  const themes = new MutationObserver(() => {
    world?.setMode(currentMode());
    dirty = true;
    wake();
  });
  themes.observe(root, { attributeFilter: ["data-theme"] });
  const sizes = new ResizeObserver(fit);
  sizes.observe(holder);

  addEventListener("scroll", stir, { passive: true, signal });
  addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") return;
      hand.toX = (event.clientX / innerWidth) * 2 - 1;
      hand.toY = 1 - (event.clientY / innerHeight) * 2;
      stir();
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

  // The scene only loads, and only draws, while the story is in view.
  const unobserve = observe(story, (inView) => {
    onScreen = inView;
    story.toggleAttribute("data-covered", !inView);
    if (!inView) return;
    last = 0;
    if (world) wake();
    else void idle().then(build);
  });

  function dispose() {
    abort.abort();
    cancelAnimationFrame(frame);
    themes.disconnect();
    sizes.disconnect();
    unobserve();
    world?.dispose();
    world = undefined;
    holder?.replaceChildren();
  }
  return dispose;
}
