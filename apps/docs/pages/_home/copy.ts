export const REPOSITORY =
  "https://github.com/thebuilder/react-intersection-observer";
export const INSTALL = "npm i react-intersection-observer";

/** The five beats of the scroll story. The scene prints the same code. */
export const beats = [
  {
    title: "Know when an element meets the viewport",
    text: "React hooks and a component for the Intersection Observer API. Typed, and under 1.4 kB.",
    code: `const { ref, inView } = useInView({
  threshold: 0.5,
});`,
  },
  {
    title: "Scroll it in, and it turns true",
    text: "Put `ref` on an element. `useInView` gives you `inView`, ready to use in your render.",
    code: `<section ref={ref}>
  {inView ? "In view" : "Waiting"}
</section>`,
  },
  {
    title: "Start before it shows",
    text: "Grow the viewport with `rootMargin`, and an image can load before someone scrolls to it.",
    code: `<InView rootMargin="200px">
  {({ ref, inView }) => (
    <figure ref={ref}>
      {inView && <img src={src} />}
    </figure>
  )}
</InView>`,
  },
  {
    title: "Do something without a render",
    text: "Record an impression or prefetch a page. `useOnInView` calls your function and leaves React state alone.",
    code: `const ref = useOnInView((inView) => {
  if (inView) record(id);
}, { triggerOnce: true });`,
  },
  {
    title: "Thousands of elements, one observer",
    text: "Elements with the same options share a single `IntersectionObserver`, so long pages stay cheap.",
    code: `{posts.map((post) => (
  <Post key={post.id} {...post} />
))}`,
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
    text: "When something should happen, but nothing on screen changes. It never causes a render.",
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
    href: "/guides/recipes#lazy-image-loading",
    title: "Load images late",
    text: "Leave them out until they are about to be seen.",
  },
  {
    href: "/guides/recipes#scroll-triggered-animation",
    title: "Animate on scroll",
    text: "Start a transition once, when the element arrives.",
  },
  {
    href: "/guides/recipes#track-an-impression",
    title: "Count impressions",
    text: "Record a view when half of it has been on screen.",
  },
  {
    href: "/guides/recipes#infinite-scrolling",
    title: "Scroll without end",
    text: "Fetch the next page before the reader reaches the last row.",
  },
];

export const testExample = `import { mockAllIsIntersecting }
from "react-intersection-observer/test-utils";

test("loads the chart when seen", () => {
  render(<Report />);
  const chart = () => screen.queryByRole("img");
  expect(chart()).toBeNull();

  mockAllIsIntersecting(true);
  expect(chart()).toBeVisible();
});`;
