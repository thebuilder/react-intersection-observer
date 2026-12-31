import { lazy, type ReactNode, Suspense, useCallback, useState } from "react";
import { useInView, useOnInView } from "react-intersection-observer";
import "./demo.css";

const DemoChart = lazy(() => import("./DemoChart"));

export type Recipe =
  | "lazy-component"
  | "reveal"
  | "impression"
  | "infinite-list";

export default function RecipeDemo({ recipe }: { recipe: Recipe }) {
  switch (recipe) {
    case "lazy-component":
      return <LazyComponentDemo />;
    case "reveal":
      return <RevealDemo />;
    case "impression":
      return <ImpressionDemo />;
    case "infinite-list":
      return <InfiniteListDemo />;
  }
}

function LazyComponentDemo() {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const { inView, ref } = useInView({
    root,
    rootMargin: "72px 0px",
    triggerOnce: true,
  });
  const onReady = useCallback(() => setLoaded(true), []);
  const progress = loaded ? "The chart has loaded" : "Loading the chart";

  return (
    <Example
      detail="The chart's code is downloaded when its place is 72px from the visible area."
      status={inView ? progress : "The chart has not been requested"}
      title="Load a chart before it arrives"
    >
      <ScrollView label="Scrollable page with a chart in it" setRoot={setRoot}>
        <Space height="18rem">Scroll down to the chart</Space>
        <div className="example__figure" ref={ref}>
          {inView ? (
            <Suspense fallback={null}>
              <DemoChart onReady={onReady} />
            </Suspense>
          ) : null}
        </div>
        <Space height="6rem" />
      </ScrollView>
    </Example>
  );
}

function RevealDemo() {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const { inView, ref } = useInView({
    root,
    rootMargin: "0px 0px -10% 0px",
    triggerOnce: true,
  });

  return (
    <Example
      detail="The text is always in the document. Only its style changes, once, when it is a little way into view."
      status={
        inView
          ? "The section has been revealed"
          : "The section has not been revealed yet"
      }
      title="Reveal a section as it arrives"
    >
      <ScrollView
        label="Scrollable page with a section in it"
        setRoot={setRoot}
      >
        <Space height="15rem">Scroll down to the section</Space>
        {/* The wrapper is observed, so the transform can't move the target. */}
        <div ref={ref}>
          <article
            className="example__card example__card--reveal"
            data-in-view={inView}
          >
            <strong>The section is ready to read</strong>
            <span className="example__note">
              A CSS transition follows <code>inView</code>.
            </span>
          </article>
        </div>
        <Space height="8rem" />
      </ScrollView>
    </Example>
  );
}

function ImpressionDemo() {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [recorded, setRecorded] = useState(false);
  const ref = useOnInView(
    (inView) => {
      if (inView) setRecorded(true);
    },
    { root, threshold: 0.5, triggerOnce: true },
  );

  return (
    <Example
      detail="Recorded once, when half of the card has been visible."
      status={recorded ? "Impression recorded" : "Nothing recorded yet"}
      title="Record one impression"
    >
      <ScrollView label="Scrollable page with a card in it" setRoot={setRoot}>
        <Space height="15rem">Scroll down to the card</Space>
        <article className="example__card" ref={ref}>
          <span className="example__note">Recommended reading</span>
          <strong>How to make visibility events useful</strong>
          <span className="example__note">
            Give the card a stable identifier, and send the event once.
          </span>
        </article>
        <Space height="7rem" />
      </ScrollView>
    </Example>
  );
}

function InfiniteListDemo() {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [items, setItems] = useState([
    "Atlas",
    "Beacon",
    "Current",
    "Drift",
    "Ember",
    "Field",
    "Glow",
    "Harbor",
  ]);
  const [loading, setLoading] = useState(false);
  const [hasNextPage, setHasNextPage] = useState(true);

  const loadMore = useCallback(() => {
    if (loading || !hasNextPage) return;

    setLoading(true);
    window.setTimeout(() => {
      setItems((current) => [...current, "Isle", "Juniper", "Kite"]);
      setHasNextPage(false);
      setLoading(false);
    }, 450);
  }, [hasNextPage, loading]);

  const { ref } = useInView({
    root,
    rootMargin: "56px 0px",
    skip: loading || !hasNextPage,
    onChange: (inView) => {
      if (inView) loadMore();
    },
  });
  const waiting = hasNextPage
    ? "One more page to load"
    : "Everything is loaded";

  return (
    <Example
      detail="An element after the last row asks for the next page. The button does the same."
      status={loading ? "Loading the next page" : waiting}
      title="Load the next page near the end"
    >
      <ScrollView label="Scrollable list of results" setRoot={setRoot}>
        <ol className="example__rows">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
        {hasNextPage ? (
          <div ref={ref}>
            <Space height="3rem">
              {loading ? "Loading" : "Keep scrolling"}
            </Space>
          </div>
        ) : (
          <Space height="3rem">End of the list</Space>
        )}
      </ScrollView>
      {hasNextPage ? (
        <button onClick={loadMore} type="button">
          Load more
        </button>
      ) : null}
    </Example>
  );
}

function Example({
  children,
  detail,
  status,
  title,
}: {
  children: ReactNode;
  detail: string;
  status: string;
  title: string;
}) {
  return (
    <section aria-label={title} className="example not-prose">
      <p className="example__intro">
        <strong>{title}</strong>
        <span className="example__note">{detail}</span>
      </p>
      {children}
      <p aria-live="polite" className="example__status">
        {status}
      </p>
    </section>
  );
}

function ScrollView({
  children,
  label,
  setRoot,
}: {
  children: ReactNode;
  label: string;
  setRoot: (node: HTMLElement | null) => void;
}) {
  return (
    <section
      aria-label={label}
      className="example__view"
      ref={setRoot}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: A labelled custom scroll viewport needs keyboard focus.
      tabIndex={0}
    >
      {children}
    </section>
  );
}

function Space({ children, height }: { children?: ReactNode; height: string }) {
  return (
    <div className="example__space" style={{ height }}>
      {children}
    </div>
  );
}
