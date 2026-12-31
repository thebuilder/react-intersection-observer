---
name: react-intersection-observer
description: Use react-intersection-observer to tell when a React element enters or leaves the viewport or a scroll container. Use when adding or fixing infinite scroll, scroll-triggered reveals, impression tracking, section highlighting, or content that is fetched or mounted as it scrolls into view in React, when React code uses IntersectionObserver, useInView, useOnInView or InView, when inView or rootMargin does not behave as expected, or when testing components that observe intersections.
---

# react-intersection-observer

## Choose the tool

| Need | Use |
| --- | --- |
| Lazy-load images or iframes | `loading="lazy"` with `width` and `height`. The browser handles it, so no observer |
| Animate in step with the scroll position | CSS scroll-driven animations, no observer |
| Visibility changes what this component renders, such as mounting a chart or map | `const { ref, inView, entry } = useInView(options)`, with `triggerOnce: true` if it should stay |
| Run a callback: analytics, prefetching, loading more, telling a parent | `const ref = useOnInView((inView, entry) => {}, options)` |
| Render props, or a wrapper element | `<InView>{({ ref, inView }) => ...}</InView>`, or `<InView as="section" onChange={...}>` around plain children |
| An element outside React | `const stop = observe(element, callback, options)` |

Prefer `useOnInView` to `useInView` plus `useEffect`. It doesn't re-render the component, and it always calls the latest callback. It needs version 10, and the `scrollMargin` option needs 10.1.

It doesn't report `false` when the element unmounts, and it starts over when an option such as `skip` changes, so `triggerOnce` can then fire again. Clear a parent's state in an effect cleanup.

The package's types document every option.

## Load more

`skip` prevents a second request while one is running, and stops a failed request from retrying in a loop. The `key` has the sentinel observed again after every page, so short pages keep loading until the screen is full, even from a cache.

```tsx
const [status, setStatus] = useState<"idle" | "loading" | "error" | "done">("idle");

const sentinelRef = useOnInView(
  (inView) => {
    // Sets "loading", then "idle", "error" or "done".
    if (inView) void loadMore();
  },
  { rootMargin: "400px 0px", skip: status !== "idle" },
);

// After the list. The cursor, or anything else that changes with each page:
// <div key={cursor} ref={sentinelRef} aria-hidden="true" />
```

Add a button that calls `loadMore`, for retries and for people who don't scroll. Give it `disabled={status === "loading"}`, because `skip` doesn't guard it.

## Reveal on scroll

Observe a wrapper that stays still and move a child, or the element can move itself out of view. Hide it in CSS with this media query, so it still shows without JavaScript, with reduced motion and in print:

```tsx
const { ref, inView } = useInView({ triggerOnce: true, fallbackInView: true });

return (
  <div ref={ref}>
    <div className="reveal" data-in={inView}>{children}</div>
  </div>
);
```

```css
@media screen and (scripting: enabled) and (prefers-reduced-motion: no-preference) {
  .reveal { transition: opacity 250ms, transform 250ms; }
  .reveal[data-in="false"] { opacity: 0; transform: translateY(1rem); }
}
```

## Get these right

- **Tall targets:** a target taller than the viewport can't reach a high `threshold`. To find the section being read, use `rootMargin: "-50% 0px"`, which shrinks the root to a line across the middle. (Browsers measure top and bottom percentages against the height, although the spec says width.) Short sections at the ends of the page may never reach that line, so handle the top and bottom of the scroll yourself.
- **Scroll containers:** pass the container as `root`, and keep it in state (`ref={setRoot}`), not in `useRef`.
- **`rootMargin`** takes only `px` and `%`. `"200"` and `"1rem"` throw. In an iframe, a positive margin does nothing for the frame's own scrolling unless `root` is its `document`. Set that in the client only.
- **First notification:** the hooks and `<InView>` drop it if the target is out of view, unless `initialInView` is set. Don't wait for a first `false`. `entry` is `undefined` until the first reported change.
- **The target must always render and have a box.** It can't depend on `inView`, or be `hidden` or `display: contents`. Reserve space for lazy content, or every placeholder is in view at once.
- **No `IntersectionObserver` in the client:** the library throws unless `fallbackInView` or `defaultFallbackInView()` is set.
- **Several refs on one element:** merge them in one `useCallback`, with each hook's `ref` in its dependencies. An inline ref is observed again on every render, which can loop. A `threshold` array on `<InView>` has the same problem, so keep it outside the component.
- **React Server Components:** a file that calls the hooks, or passes a function to `<InView>`, needs `"use client"`.

## Test it

`jsdom` has no `IntersectionObserver`, and the one in `happy-dom` never reports anything. Use the mock. With test globals on, import `react-intersection-observer/test-utils` in a setup file and it sets itself up. Without them, Testing Library doesn't clean up or use `act` either, so do it all yourself:

```tsx
import { act, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import {
  mockAllIsIntersecting,
  resetIntersectionMocking,
  setupIntersectionMocking,
} from "react-intersection-observer/test-utils";

beforeEach(() => setupIntersectionMocking(vi.fn));
afterEach(() => {
  cleanup();
  resetIntersectionMocking();
});

// In a test, after rendering:
act(() => mockAllIsIntersecting(true));
```

- `mockIsIntersecting(element, true)` triggers one element, which must have the `ref`. If several hooks share it, only the first one hears it. A number crosses thresholds: `0.3` stays out of view at `threshold: 0.5`.
- After `triggerOnce` has fired, `mockIsIntersecting` throws. Use `mockAllIsIntersecting` to check that nothing fires again.
- To prove real scrolling and layout, use Vitest Browser Mode without the mock. Its tests run in an iframe, see `rootMargin` above.

## Read more

- https://rio.thebuilder.dk/guides/recipes.md has complete components.
- https://rio.thebuilder.dk/guides/troubleshooting.md explains the problems above.
- https://rio.thebuilder.dk/llms.txt lists the rest of the docs.
