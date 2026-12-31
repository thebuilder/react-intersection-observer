// Renders the landing page's Open Graph card (1200x630) to public/og-landing.png
// with Takumi, the renderer Blume uses for the per-page cards. The card is the
// landing page's headline beside a still of its scene, `og-scene.png`: the page
// at 1200x630 in the dark theme, with everything but the canvas hidden.
//
// Run it once and commit the PNG:  pnpm --filter docs og
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { render } from "takumi-js";
import { container, image, text } from "takumi-js/helpers";
import { palettes } from "../theme/palette.ts";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const OUT = at("../public/og-landing.png");
const { background, foreground, muted } = palettes.dark;

const font = async (name, family) => ({
  name,
  data: await readFile(
    at(
      `../node_modules/@fontsource-variable/${family}/files/${family}-latin-wght-normal.woff2`,
    ),
  ),
});

const logo = (await readFile(at("../public/logo-og.svg"), "utf8")).replaceAll(
  "currentColor",
  foreground,
);

const scene = await readFile(at("./og-scene.png"));
const svg = `data:image/svg+xml;base64,${Buffer.from(logo).toString("base64")}`;
const words = (value, style) =>
  text(value, { fontFamily: "Familjen Grotesk", ...style });

const card = container({
  style: {
    backgroundColor: background,
    display: "flex",
    height: "100%",
    width: "100%",
  },
  children: [
    image({
      src: `data:image/png;base64,${scene.toString("base64")}`,
      style: {
        height: 630,
        left: 0,
        position: "absolute",
        top: 0,
        width: 1200,
      },
    }),
    container({
      style: {
        display: "flex",
        flexDirection: "column",
        height: "100%",
        justifyContent: "space-between",
        padding: "56px 60px",
        width: 620,
      },
      children: [
        image({ src: svg, width: 324, height: 64 }),
        words("Know when an element meets the viewport", {
          color: foreground,
          fontSize: 76,
          fontWeight: 600,
          letterSpacing: "-0.03em",
          lineHeight: 1,
          width: 500,
        }),
        words("React hooks and a component for the Intersection Observer API", {
          color: muted,
          fontSize: 28,
          fontWeight: 500,
          lineHeight: 1.35,
          width: 440,
        }),
      ],
    }),
  ],
});

const png = await render(card, {
  fonts: [await font("Familjen Grotesk", "familjen-grotesk")],
  format: "png",
  height: 630,
  width: 1200,
});
await writeFile(OUT, png);
console.log(`Wrote ${OUT} (${png.length} bytes)`);
