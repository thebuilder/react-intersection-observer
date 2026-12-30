/**
 * The file the scene is set in. Each beat is a list of lines, each line a list
 * of tokens:
 *
 *   t  text            k  keyword         f  call or tag     n  value
 *   v  the `inView` binding, in the accent of the values it turns into
 *   +  the part that lifts off the surface when the beat arrives
 *   -  the part that steps back when it does
 *
 * A plain string is a heading, set large. An empty string is a gap.
 */
export type Token = readonly [
  kind: "t" | "k" | "f" | "n" | "v" | "+" | "-",
  text: string,
];
export type Line = string | readonly Token[];

export const wide: readonly (readonly Line[])[] = [
  [
    "// Know when an element",
    "// meets the viewport",
    "",
    [
      ["k", "const"],
      ["t", " { ref, "],
      ["v", "inView"],
      ["t", " } = "],
      ["f", "useInView"],
      ["t", "({"],
    ],
    [
      ["t", "  threshold: "],
      ["n", "0.5"],
      ["t", ","],
    ],
    [["t", "});"]],
  ],
  [
    "// Scroll it in,",
    "// and it turns true",
    "",
    [
      ["t", "<"],
      ["f", "section"],
      ["t", " ref={ref}>"],
    ],
    [
      ["t", "  {inView ? "],
      ["+", '"In view"'],
      ["t", " : "],
      ["-", '"Waiting"'],
      ["t", "}"],
    ],
    [
      ["t", "</"],
      ["f", "section"],
      ["t", ">"],
    ],
  ],
  [
    "// Start before it shows",
    "",
    [
      ["t", "<"],
      ["f", "InView"],
      ["+", ' rootMargin="200px"'],
      ["t", " triggerOnce>"],
    ],
    [["t", "  {({ ref, inView }) => ("]],
    [
      ["t", "    <"],
      ["f", "figure"],
      ["t", " ref={ref}>"],
    ],
    [
      ["t", "      {inView && <"],
      ["f", "img"],
      ["t", " src={src} />}"],
    ],
    [
      ["t", "    </"],
      ["f", "figure"],
      ["t", ">"],
    ],
    [["t", "  )}"]],
    [
      ["t", "</"],
      ["f", "InView"],
      ["t", ">"],
    ],
  ],
  [
    "// Do something",
    "// without a render",
    "",
    [
      ["k", "const"],
      ["t", " ref = "],
      ["f", "useOnInView"],
      ["t", "((inView) => {"],
    ],
    [
      ["k", "  if"],
      ["t", " (inView) "],
      ["+", "record(id);"],
    ],
    [
      ["t", "}, { triggerOnce: "],
      ["n", "true"],
      ["t", " });"],
    ],
  ],
  [
    [
      ["t", "{posts."],
      ["f", "map"],
      ["t", "((post) => ("],
    ],
    [
      ["t", "  <"],
      ["f", "Post"],
      ["t", " key={post.id} {...post} />"],
    ],
    [["t", "))}"]],
  ],
];

/** The same file for a narrow screen: at most 26 characters to a line. */
export const narrow: readonly (readonly Line[])[] = [
  [
    "// Know when an",
    "// element meets",
    "// the viewport",
    "",
    [
      ["k", "const"],
      ["t", " { ref, "],
      ["v", "inView"],
      ["t", " } ="],
    ],
    [
      ["t", "  "],
      ["f", "useInView"],
      ["t", "({"],
    ],
    [
      ["t", "    threshold: "],
      ["n", "0.5"],
      ["t", ","],
    ],
    [["t", "  });"]],
  ],
  [
    "// Scroll it in,",
    "// and it turns",
    "// true",
    "",
    [
      ["t", "<"],
      ["f", "section"],
      ["t", " ref={ref}>"],
    ],
    [["t", "  {inView"]],
    [
      ["t", "    ? "],
      ["+", '"In view"'],
    ],
    [
      ["t", "    : "],
      ["-", '"Waiting"'],
      ["t", "}"],
    ],
    [
      ["t", "</"],
      ["f", "section"],
      ["t", ">"],
    ],
  ],
  [
    "// Start before",
    "// it shows",
    "",
    [
      ["t", "<"],
      ["f", "InView"],
    ],
    [["+", '  rootMargin="200px"']],
    [["t", "  triggerOnce>"]],
    [["t", "  {({ ref, inView }) =>"]],
    [
      ["t", "    <"],
      ["f", "figure"],
      ["t", " ref={ref}>"],
    ],
    [
      ["t", "      {inView && <"],
      ["f", "img"],
    ],
    [["t", "        src={src} />}"]],
    [
      ["t", "    </"],
      ["f", "figure"],
      ["t", ">}"],
    ],
    [
      ["t", "</"],
      ["f", "InView"],
      ["t", ">"],
    ],
  ],
  [
    "// Do something",
    "// without",
    "// a render",
    "",
    [
      ["k", "const"],
      ["t", " ref = "],
      ["f", "useOnInView"],
      ["t", "("],
    ],
    [["t", "  (inView) => {"]],
    [
      ["k", "    if"],
      ["t", " (inView)"],
    ],
    [["+", "      record(id);"]],
    [["t", "  },"]],
    [
      ["t", "  { triggerOnce: "],
      ["n", "true"],
      ["t", " }"],
    ],
    [["t", ");"]],
  ],
  [
    [
      ["t", "{posts."],
      ["f", "map"],
      ["t", "((post) => ("],
    ],
    [
      ["t", "  <"],
      ["f", "Post"],
      ["t", " key={post.id}"],
    ],
    [["t", "    {...post} />"]],
    [["t", "))}"]],
  ],
];

/** What the cards in the last beat show, between the photos. */
export const cardSnippets: readonly (readonly (readonly Token[])[])[] = [
  [
    [
      ["k", "const"],
      ["t", " { ref, inView } = "],
      ["f", "useInView"],
      ["t", "({"],
    ],
    [
      ["t", "  threshold: "],
      ["n", "0.5"],
      ["t", ","],
    ],
    [["t", "});"]],
    [],
    [
      ["t", "<"],
      ["f", "section"],
      ["t", " ref={ref}>"],
    ],
    [
      ["t", "  {inView ? "],
      ["n", '"In view"'],
      ["t", " : "],
      ["n", '"Waiting"'],
      ["t", "}"],
    ],
    [
      ["t", "</"],
      ["f", "section"],
      ["t", ">"],
    ],
  ],
  [
    [
      ["t", "<"],
      ["f", "InView"],
      ["t", " triggerOnce>"],
    ],
    [["t", "  {({ ref, inView }) => ("]],
    [
      ["t", "    <"],
      ["f", "figure"],
      ["t", " ref={ref}>"],
    ],
    [
      ["t", "      {inView && <"],
      ["f", "img"],
      ["t", " src={src} />}"],
    ],
    [
      ["t", "    </"],
      ["f", "figure"],
      ["t", ">"],
    ],
    [["t", "  )}"]],
    [
      ["t", "</"],
      ["f", "InView"],
      ["t", ">"],
    ],
  ],
  [
    [
      ["k", "const"],
      ["t", " ref = "],
      ["f", "useOnInView"],
      ["t", "("],
    ],
    [["t", "  (inView) => {"]],
    [
      ["k", "    if"],
      ["t", " (inView) "],
      ["f", "record"],
      ["t", "(id);"],
    ],
    [["t", "  },"]],
    [
      ["t", "  { threshold: "],
      ["n", "0.5"],
      ["t", ", triggerOnce: "],
      ["n", "true"],
      ["t", " },"],
    ],
    [["t", ");"]],
  ],
];
