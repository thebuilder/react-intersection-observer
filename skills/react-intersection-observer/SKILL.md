---
name: react-intersection-observer
description: Use react-intersection-observer to tell when a React element enters or leaves the viewport or a scroll container. Use when adding or fixing lazy loading, scroll-triggered reveals, infinite scroll, impression tracking, prefetching or section highlighting in React, when code imports useInView, useOnInView or InView, or when testing components that observe intersections.
---

# react-intersection-observer

Install it with the project's package manager if it is not in `package.json`:

```sh
npm install react-intersection-observer
```

Types are included. Do not add a scroll listener or a hand-written `IntersectionObserver` next to it.

## Choose an API

| Need | Use |
| --- | --- |
| Visibility changes what renders | `useInView` |
| A side effect only: analytics, prefetching, logging | `useOnInView`, which never re-renders the component |
| Render props, or a wrapper around plain children | `<InView>` |
| A DOM element you own outside React | `observe(element, callback, options)`, which returns a cleanup function |

They are named exports. There is no default export.

```tsx
import { useInView } from "react-intersection-observer";

export function LazyImage({ src, alt }: { src: string; alt: string }) {
  const { ref, inView } = useInView({
    rootMargin: "200px 0px",
    triggerOnce: true,
  });

  return (
    <div ref={ref} style={{ aspectRatio: "16 / 9" }}>
      {inView ? <img src={src} alt={alt} /> : null}
    </div>
  );
}
```

```tsx
import { useOnInView } from "react-intersection-observer";

export function TrackedCard({ id, onSeen }: { id: string; onSeen: (id: string) => void }) {
  const ref = useOnInView(
    (inView) => {
      if (inView) onSeen(id);
    },
    { threshold: 0.5, triggerOnce: true },
  );

  return <article ref={ref}>Card {id}</article>;
}
```

`useInView` also returns `entry`, the latest `IntersectionObserverEntry`, and supports `const [ref, inView, entry] = useInView()`.

`<InView>` with a function as its child passes `{ ref, inView, entry }`. With plain children it renders a wrapper element, `div` unless you set `as`, and observes that.

## Options

| Option | Default | Purpose |
| --- | --- | --- |
| `threshold` | `0` | How much of the target must be visible, from `0` to `1`, or an array of ratios. |
| `rootMargin` | `"0px"` | Grow or shrink the root. Positive values trigger early. |
| `root` | `null` | A scroll container that is an ancestor of the target. `null` is the viewport. |
| `scrollMargin` | `"0px"` | Like `rootMargin`, for scroll containers nested inside the root. |
| `triggerOnce` | `false` | Stop observing after the target first comes into view. |
| `skip` | `false` | Do not observe. Keeps the current state. |
| `initialInView` | `false` | The state before the observer reports, also on the server. |
| `fallbackInView` | none | The state in a client without `IntersectionObserver`. Without it, the library throws there. |
| `onChange` | none | `(inView, entry) => void`, called next to the state update. |

`useOnInView` does not accept `onChange`, `initialInView` or `fallbackInView`.

## Get these right

- **Attach `ref` to a DOM element that always renders.** If the observed element only renders when `inView` is true, it never comes into view.
- **Give the target a size.** Reserve space for lazy content, or every placeholder is in view at once and the page jumps.
- **Keep a custom `root` in state, not in a ref object.** The hook has to run again once the element exists: `const [root, setRoot] = useState<HTMLDivElement | null>(null)`, then `ref={setRoot}` on the container.
- **`rootMargin` takes pixels and percentages only**, as in `"200px 0px"`. `"200"` and `"1rem"` throw. In an iframe it is ignored unless you also set `root: document`.
- **Do not wait for a first `false`.** The initial out-of-view notification is not reported, unless `initialInView` is `true`. Callbacks run on changes after that.
- **`entry` is `undefined` at first.** Guard it, and never read it during server rendering.
- **Do not animate the observed element out of its own trigger area.** Observe a still wrapper and transform a child.
- **A tall target may never reach a high `threshold`.** Use `rootMargin` for elements larger than the viewport.
- In React Server Components, call the hooks from a file with `"use client"`.
- To combine refs on one element, merge them in a `useCallback` ref that calls each one.

## Test it

DOM emulators have no `IntersectionObserver`. For callbacks and state, use the mock:

```tsx
import { mockAllIsIntersecting } from "react-intersection-observer/test-utils";

mockAllIsIntersecting(true);
```

- With global `beforeEach`, `afterEach` and `vi` or `jest`, importing `react-intersection-observer/test-utils` in a setup file installs and resets the mock.
- Without globals, call `setupIntersectionMocking(vi.fn)` before each test and `resetIntersectionMocking()` after.
- `mockIsIntersecting(element, value)` triggers one element. Pass a number instead of a boolean to cross a threshold.
- To prove real scrolling and layout, test in a browser, such as Vitest Browser Mode, without the mock.

## Read more

- https://rio.thebuilder.dk/llms.txt lists every page of the docs. Add `.md` to a page's URL for its Markdown.
- https://rio.thebuilder.dk/guides/troubleshooting.md covers targets that never come into view, flicker, and merging refs.
- https://rio.thebuilder.dk/guides/recipes.md has complete lazy loading, reveal, impression and infinite scroll components.
