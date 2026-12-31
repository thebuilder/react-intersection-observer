import { defineConfig } from "blume";
import { vercel } from "blume/analytics";
import { custom, filesystem } from "blume/sources";

import { githubReleaseChangelogSource } from "./sources/github-releases";
import { codeThemes } from "./theme/code";
import { landingDrawer } from "./theme/landing-drawer";
import { palettes } from "./theme/palette";

const { dark, light } = palettes;
// The weight range is read from the file.
const fontFile = (family: string) => ({
  src: `./node_modules/@fontsource-variable/${family}/files/${family}-latin-wght-normal.woff2`,
});
const sans = {
  name: "Familjen Grotesk",
  variants: [fontFile("familjen-grotesk")],
};

export default defineConfig({
  title: "React Intersection Observer",
  description:
    "React hooks and a component for the Intersection Observer API. Scroll animations, on-demand loading, impressions, and infinite scroll.",
  logo: {
    image: "/logo-horizontal.svg",
    // The horizontal mark already carries the wordmark, so hide the extra text
    // label the header would otherwise render beside it (empty string = hidden).
    text: "",
  },
  analytics: [vercel()],
  integrations: [landingDrawer()],
  github: {
    owner: "thebuilder",
    repo: "react-intersection-observer",
    dir: "apps/docs",
  },
  content: {
    sources: [
      filesystem({ root: "docs" }),
      custom(
        githubReleaseChangelogSource({
          owner: "thebuilder",
          repo: "react-intersection-observer",
        }),
      ),
    ],
  },
  // The page that chose between the two testing guides.
  redirects: [{ from: "/testing", to: "/testing/mocking-intersections" }],
  navigation: {
    tabs: [
      { label: "Docs", path: "/", href: "/overview" },
      { label: "Changelog", path: "/changelog", href: "/changelog" },
    ],
  },
  theme: {
    // The rest of the tokens are in theme.css.
    accent: { light: light.accent, dark: dark.accent },
    background: { light: light.background, dark: dark.background },
    fonts: {
      body: sans,
      display: sans,
      mono: {
        name: "Red Hat Mono",
        fallback: "mono",
        variants: [fontFile("red-hat-mono")],
      },
    },
    mode: "system",
  },
  markdown: {
    code: { theme: codeThemes },
  },
  seo: {
    // The per-page cards use the dark colourway, like the landing card does. `logo-og.svg` is
    // the horizontal mark with currentColor strokes so Blume paints it in the
    // light `foreground` on the dark background.
    og: {
      logo: "/logo-og.svg",
      palette: {
        accent: dark.accent,
        background: dark.background,
        foreground: dark.foreground,
        muted: dark.muted,
        border: "#2b263a",
      },
    },
  },
  agents: {
    llmsTxt: true,
    // The same files `npx skills add thebuilder/react-intersection-observer` installs.
    skills: "../../skills",
  },
});
