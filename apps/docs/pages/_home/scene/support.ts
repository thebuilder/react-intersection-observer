/**
 * The scene needs room: a window this small is usually a page zoomed in, where
 * text on a canvas would not grow with the rest. A phone on its side is the
 * exception, told apart by its touch screen. With forced colours, the page is left to the system's palette.
 */
export const SCENE_QUERY =
  "(forced-colors: none) and (min-width: 20em) and (min-height: 30em), (forced-colors: none) and (min-width: 50em) and (min-height: 19em) and (pointer: coarse)";

/** The same check runs inline in `Story.astro`, before first paint. */
export const canPlay = () =>
  "WebGL2RenderingContext" in window &&
  !(navigator as { connection?: { saveData?: boolean } }).connection
    ?.saveData &&
  matchMedia(SCENE_QUERY).matches;

/** Whether WebGL starts at all. Slower, so only asked before loading the scene. */
export const hasWebGL = () => {
  const context = document.createElement("canvas").getContext("webgl2");
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  return Boolean(context);
};
