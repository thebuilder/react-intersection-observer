import { type Palette, palettes } from "./palette";

/** A Shiki theme with four colours, so code reads the same here as in the scene. */
const theme = (name: string, { code, dark }: Palette) => ({
  name,
  type: dark ? ("dark" as const) : ("light" as const),
  colors: {
    "editor.background": code.background,
    "editor.foreground": code.text,
  },
  settings: [
    { settings: { background: code.background, foreground: code.text } },
    {
      scope: ["comment", "punctuation.definition.comment"],
      settings: { foreground: code.comment },
    },
    {
      scope: ["keyword.control", "keyword.operator.new", "storage"],
      settings: { foreground: code.keyword },
    },
    {
      scope: [
        "entity.name.function",
        "entity.name.tag",
        "entity.name.type",
        "support.class.component",
        "support.function",
        "support.type.primitive",
      ],
      settings: { foreground: code.call },
    },
    {
      scope: [
        "string",
        "constant.numeric",
        "constant.language",
        "punctuation.definition.string",
      ],
      settings: { foreground: code.value },
    },
  ],
});

export const codeThemes = {
  dark: theme("observer-dark", palettes.dark),
  light: theme("observer-light", palettes.light),
};
