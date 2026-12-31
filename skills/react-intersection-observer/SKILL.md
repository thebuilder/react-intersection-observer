---
name: react-intersection-observer
description: Use react-intersection-observer to tell when a React element enters or leaves the viewport or a scroll container. Use when adding or fixing infinite scroll, scroll-triggered reveals, impression tracking, prefetching, mounting heavy components on demand or section highlighting in React, when code imports useInView, useOnInView or InView, when inView or rootMargin does not behave as expected, or when testing components that observe intersections.
---

# react-intersection-observer

## Choose the tool

| Need | Use |
| --- | --- |
| Lazy-load images or iframes | `loading="lazy"` with `width` and `height`. The browser handles it, so no observer |
| Animate in step with the scroll position | CSS scroll-driven animations, no observer |
| Visibility changes what this component renders, such as mounting a chart or map | `const { ref, inView, entry } = useInView(options)` |
| Run a callback: analytics, prefetching, loading more, telling a parent | `const ref = useOnInView((inView, entry) => {}, options)` |
| Render props, or a wrapper element | `<InView>{({ ref, inView }) => ...}</InView>`, or `<InView as="section" onChange={...}>` around plain children |
| An element outside React | `const stop = observe(element, callback, options)` |

Prefer `useOnInView` to `useInView` plus `useEffect`. It doesn't re-render the component, and it always calls the latest callback. It needs version 10, and the `scrollMargin` option needs 10.1.

The package's types document every option. `useOnInView` doesn't take `onChange`, `initialInView` or `fallbackInView`.

## Load more

`skip` is the guard against double requests. When it turns off, the sentinel is observed again, so short pages keep loading until the screen is full. Nothing else is needed: no effect and no in-flight ref.

```tsx
const [status, setStatus] = useState<"idle" | "loading" | "error" | "done">("idle");

const sentinelRef = useOnInView(
  (inView) => {
    // Sets "loading", then "idle", "error" or "done".
    if (inView) void loadMore();
  },
  { rootMargin: "400px 0px", skip: status !== "idle" },
);
```

Put the sentinel after the list. Add a button that calls `loadMore`, for retries and for people who don't scroll.

## Reveal on scroll

Observe a wrapper that stays still and move a child, or the element can move itself out of view. Hide it in CSS, only when scripts and motion are on, so the content is never lost:

```tsx
const { ref, inView } = useInView({ triggerOnce: true, fallbackInView: true });

return (
  <div ref={ref}>
    <div className="reveal" data-in={inView}>{children}</div>
  </div>
);
```

```css
@media (scripting: enabled) and (prefers-reduced-motion: no-preference) {
  .reveal { transition: opacity 250ms, transform 250ms; }
  .reveal[data-in="false"] { opacity: 0; transform: translateY(1rem); }
}
```

## Get these right

- **Tall targets:** a target taller than the viewport can't reach a high `threshold`. To find the section being read, use `rootMargin: "-50% 0px"`, which shrinks the root to a line across the middle.
- **Scroll containers:** pass the container as `root`, and keep it in state (`ref={setRoot}`), not in `useRef`.
- **`rootMargin`** takes only `px` and `%`. `"200"` and `"1rem"` throw. In an iframe it is ignored unless you set `root: document`.
- **First notification:** it is dropped if the target is out of view, unless `initialInView` is `true`. Don't wait for a first `false`. `entry` is `undefined` until the first reported change.
- **The target must always render and have a box.** It can't depend on `inView`, or be `hidden` or `display: contents`. Reserve space for lazy content, or every placeholder is in view at once.
- **Flicker** means the state change moves the target. Keep the layout the same in both states.
- **No `IntersectionObserver` in the client:** the library throws unless `fallbackInView` or `defaultFallbackInView()` is set.
- **Several refs on one element:** merge them in one `useCallback`.
- **React Server Components:** the file that calls the hooks needs `"use client"`.

## Test it

`jsdom` and `happy-dom` have no `IntersectionObserver`. Use the mock:

```tsx
import { afterEach, beforeEach, vi } from "vitest";
import {
  mockAllIsIntersecting,
  resetIntersectionMocking,
  setupIntersectionMocking,
} from "react-intersection-observer/test-utils";

beforeEach(() => setupIntersectionMocking(vi.fn));
afterEach(resetIntersectionMocking);
```

- With test globals on, importing `react-intersection-observer/test-utils` in a setup file replaces those two lines.
- After rendering, call `mockAllIsIntersecting(true)`, or `mockIsIntersecting(element, true)` for one element with the `ref`. A number crosses thresholds: `0.3` stays out of view at `threshold: 0.5`.
- After `triggerOnce` has fired, `mockIsIntersecting` throws. Use `mockAllIsIntersecting` to check that nothing fires again.
- To prove real scrolling and layout, use Vitest Browser Mode without the mock.

## Read more

- https://rio.thebuilder.dk/guides/recipes.md has complete components.
- https://rio.thebuilder.dk/guides/troubleshooting.md explains the problems above.
- https://rio.thebuilder.dk/llms.txt lists the rest of the docs.
