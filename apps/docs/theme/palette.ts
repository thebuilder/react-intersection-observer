/**
 * The two colourways in one place, for the parts that can't read a CSS custom
 * property: the Three.js scene, the Shiki themes and the share images.
 * `theme.css` holds the same values as Blume tokens. Keep the two in step.
 */
export interface Palette {
  dark: boolean;
  /** Page background, and the surface the code is set on. */
  background: string;
  /** The surface where the light falls on it. */
  lit: string;
  /** A panel lying on the surface, such as a code card. */
  panel: string;
  foreground: string;
  muted: string;
  accent: string;
  code: {
    text: string;
    keyword: string;
    call: string;
    value: string;
    comment: string;
    background: string;
  };
}

export const palettes: Record<"dark" | "light", Palette> = {
  dark: {
    dark: true,
    background: "#0f0c17",
    lit: "#211a42",
    panel: "#241d3d",
    foreground: "#f6f4ff",
    muted: "#c2bcd4",
    accent: "#a493f5",
    code: {
      text: "#f2efff",
      keyword: "#a493f5",
      call: "#7fe6ec",
      value: "#ffd9a8",
      comment: "#a9a3bd",
      background: "#181325",
    },
  },
  light: {
    dark: false,
    background: "#f4f2fb",
    lit: "#ffffff",
    panel: "#efecf8",
    foreground: "#1e1833",
    muted: "#453d60",
    accent: "#6650cc",
    code: {
      text: "#1e1833",
      keyword: "#5a43bd",
      call: "#5a43bd",
      value: "#08697a",
      comment: "#645d7e",
      background: "#eae6f6",
    },
  },
};

export type Mode = "dark" | "light";

/** How the scene on the landing page is coloured and lit. */
export interface Look {
  background: string;
  paper: string;
  /** The frame, and the dashes around what `rootMargin` adds. */
  frame: string;
  margin: string;
  spark: string;
  /** Blocks out of view. */
  asleep: string;
  /** What they wake up in. The first is the logo's. */
  awake: string[];
  ink: string;
  /** Light from below, and how bright the sky and the sun are. */
  ground: string;
  sky: number;
  sun: number;
}

export const looks: Record<Mode, Look> = {
  dark: {
    background: palettes.dark.background,
    paper: "#2a2250",
    frame: palettes.dark.foreground,
    margin: palettes.dark.code.call,
    spark: palettes.dark.code.value,
    asleep: "#443a78",
    awake: ["#a493f5", "#7fe6ec", "#ffd9a8", "#f7a49b", "#f1eeff"],
    ink: "#1a1430",
    ground: "#6f5fd0",
    sky: 1.5,
    sun: 2.6,
  },
  light: {
    background: palettes.light.background,
    paper: "#ffffff",
    frame: palettes.light.foreground,
    margin: palettes.light.accent,
    spark: palettes.light.accent,
    asleep: "#cfc8e6",
    awake: ["#8f7cf0", "#58cdd6", "#ffc278", "#f3938b", "#b9f0d2"],
    ink: "#1a1430",
    ground: "#cfc6ff",
    sky: 2,
    sun: 2.1,
  },
};
