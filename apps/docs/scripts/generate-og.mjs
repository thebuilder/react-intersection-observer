// Renders the landing page's Open Graph card (1200x630) to public/og-home.png
// with Takumi, the renderer Blume uses for the per-page cards. The card is a
// still of the landing page: its file of code, with the headline as a comment.
//
// Run it once and commit the PNG:  pnpm --filter docs og
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { render } from "takumi-js";
import { container, image, text } from "takumi-js/helpers";
import { palettes } from "../theme/palette.ts";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const OUT = at("../public/og-home.png");
const { background, code, foreground, muted } = palettes.dark;

const font = async (name, family) => ({
  name,
  data: await readFile(
    at(
      `../node_modules/@fontsource-variable/${family}/files/${family}-latin-wght-normal.woff2`,
    ),
  ),
});

const line = (parts, style) =>
  container({
    style: { display: "flex", whiteSpace: "pre", ...style },
    children: parts.map(([value, color]) =>
      text(value, { color, fontFamily: "Red Hat Mono", whiteSpace: "pre" }),
    ),
  });

const heading = (value) =>
  line(
    [
      ["// ", code.keyword],
      [value, foreground],
    ],
    { fontSize: 72, fontWeight: 700, lineHeight: 1.22 },
  );
const codeLine = (parts) =>
  line(parts, { fontSize: 46, fontWeight: 500, lineHeight: 1.6 });

const logo = (await readFile(at("../public/logo-og.svg"), "utf8")).replaceAll(
  "currentColor",
  foreground,
);

const card = container({
  style: {
    backgroundColor: background,
    display: "flex",
    flexDirection: "column",
    height: "100%",
    justifyContent: "space-between",
    padding: "56px 64px",
    width: "100%",
  },
  children: [
    image({
      src: `data:image/svg+xml;base64,${Buffer.from(logo).toString("base64")}`,
      width: 338,
      height: 56,
    }),
    container({
      style: { display: "flex", flexDirection: "column" },
      children: [
        heading("Know when an element"),
        heading("meets the viewport"),
        container({ style: { height: 22 } }),
        codeLine([
          ["const", code.keyword],
          [" { ref, ", code.text],
          ["inView", code.call],
          [" } = ", code.text],
          ["useInView", code.call],
          ["();", code.text],
        ]),
      ],
    }),
    text("React hooks and a component for the Intersection Observer API", {
      color: muted,
      fontFamily: "Familjen Grotesk",
      fontSize: 32,
      fontWeight: 500,
    }),
  ],
});

const png = await render(card, {
  fonts: await Promise.all([
    font("Red Hat Mono", "red-hat-mono"),
    font("Familjen Grotesk", "familjen-grotesk"),
  ]),
  format: "png",
  height: 630,
  width: 1200,
});
await writeFile(OUT, png);
console.log(`Wrote ${OUT} (${png.length} bytes)`);
