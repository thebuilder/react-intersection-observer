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
