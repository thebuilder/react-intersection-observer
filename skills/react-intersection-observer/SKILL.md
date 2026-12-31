---
name: react-intersection-observer
description: Use react-intersection-observer to tell when a React element enters or leaves the viewport or a scroll container. Use when adding or fixing infinite scroll, scroll-triggered reveals, impression tracking, section highlighting, or content that is fetched or mounted as it scrolls into view in React, when React code uses IntersectionObserver, useInView, useOnInView or InView, or when testing components that observe intersections.
---

# react-intersection-observer

Some jobs need no observer: use `loading="lazy"` for images and iframes, and CSS scroll-driven animations to follow the scroll position.

For the rest, read the page that fits before writing code:

- [Recipes](https://rio.thebuilder.dk/guides/recipes.md): mounting on demand, reveals, impressions, infinite lists
- [Core APIs](https://rio.thebuilder.dk/api/core-apis.md): choosing between `useInView`, `useOnInView` and `<InView>`
- [Options](https://rio.thebuilder.dk/api/configuration.md): `root`, `rootMargin`, `threshold`, `skip` and the rest
- [Troubleshooting](https://rio.thebuilder.dk/guides/troubleshooting.md): never in view, tall sections, iframes, flicker, several refs
- [Testing](https://rio.thebuilder.dk/testing/mocking-intersections.md): the mock for Vitest and Jest

[llms.txt](https://rio.thebuilder.dk/llms.txt) lists every page. Without network access, use the types in `node_modules/react-intersection-observer`.
