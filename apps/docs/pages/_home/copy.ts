export const REPOSITORY =
  "https://github.com/thebuilder/react-intersection-observer";
export const INSTALL = "npm i react-intersection-observer";
export const AGENT_PROMPT =
  "Use react-intersection-observer in this project. Install its skill with `npx skills add thebuilder/react-intersection-observer`, read it, then ask me which elements should react to coming into view.";

/** The five beats of the scroll story. */
export const beats = [
  {
    title: "Know when an element meets the viewport",
    text: "React hooks and a component for the Intersection Observer API. Typed, and under 1.4 kB each.",
  },
  {
    title: "Asleep until it shows",
    text: "With a threshold of 0.5, `inView` turns true once half of the element is in view, and false when it leaves.",
    code: `const { ref, inView } = useInView({
  threshold: 0.5,
});

<p ref={ref}>{inView ? "Hi!" : "Zzz"}</p>`,
  },
  {
    title: "Wake it up early",
    text: "`rootMargin` makes the viewport larger, so a chart can load before anyone scrolls to it. `triggerOnce` keeps it awake.",
    code: `<InView rootMargin="200px" triggerOnce>
  {({ ref, inView }) => (
    <div ref={ref} className="chart">
      {inView && <Chart />}
    </div>
  )}
</InView>`,
  },
  {
    title: "Count it, without a render",
    text: "`useOnInView` calls your function and leaves React state alone. Use it for impressions, or to prefetch a page.",
    code: `const ref = useOnInView((inView) => {
  if (inView) record(id);
}, { triggerOnce: true });`,
    report: "`record(id)` called {recorded} times",
  },
  {
    title: "Thousands of elements, one observer",
    text: "Elements with the same options share a single `IntersectionObserver`, so long pages stay cheap.",
    code: `{posts.map((post) => (
  <Post key={post.id} {...post} />
))}`,
    report: "{total} elements here, {inView} in view",
  },
];

export const ways = [
  {
    name: "useInView",
    text: "When being in view changes what you render.",
    code: `const { ref, inView } = useInView();

return (
  <section ref={ref}>
    {inView && <Map />}
  </section>
);`,
  },
  {
    name: "useOnInView",
    text: "When something should happen, but nothing on screen changes. The hook itself never causes a render.",
    code: `const ref = useOnInView((inView) => {
  if (inView) prefetch("/pricing");
});`,
  },
  {
    name: "<InView>",
    text: "When a component fits better than a hook, such as inside a list.",
    code: `<InView triggerOnce>
  {({ ref, inView }) => (
    <li ref={ref}>{inView && <Row />}</li>
  )}
</InView>`,
  },
];

export const uses = [
  {
    href: "/guides/recipes#load-a-component-when-it-is-close",
    title: "Load on demand",
    text: "Fetch a chart, map or video player just before it's needed.",
  },
  {
    href: "/guides/recipes#scroll-triggered-animation",
    title: "Animate on scroll",
    text: "Start a transition once, when the element arrives.",
  },
  {
    href: "/guides/recipes#track-an-impression",
    title: "Count impressions",
    text: "Record a view when half of the element has been on screen.",
  },
  {
    href: "/guides/recipes#infinite-scrolling",
    title: "Infinite scroll",
    text: "Fetch the next page before the reader reaches the last row.",
  },
];

export const firstExample = `import { useInView } from
  "react-intersection-observer";

export function Section() {
  const { ref, inView } = useInView();

  return (
    <section ref={ref}>
      {inView ? "In view" : "Waiting"}
    </section>
  );
}`;

export const testExample = `import { mockAllIsIntersecting } from
  "react-intersection-observer/test-utils";

test("loads the chart when seen", () => {
  render(<Report />);
  const chart = () =>
    screen.queryByRole("img");
  expect(chart()).toBeNull();

  mockAllIsIntersecting(true);
  expect(chart()).toBeVisible();
});`;
