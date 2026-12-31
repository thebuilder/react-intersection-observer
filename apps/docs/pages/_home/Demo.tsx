import {
  type CSSProperties,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { useInView } from "react-intersection-observer";

const pictures = [
  "coast",
  "alps",
  "dunes",
  "forest",
  "coast",
  "alps",
  "dunes",
  "forest",
];

interface Options {
  root: Element | null;
  rootMargin: string;
  threshold: number;
  triggerOnce: boolean;
}

function Picture({
  index,
  name,
  onChange,
  options,
}: {
  index: number;
  name: string;
  onChange: (index: number, inView: boolean) => void;
  options: Options;
}) {
  const { ref, inView } = useInView({
    ...options,
    skip: !options.root,
    onChange: (next) => onChange(index, next),
  });

  return (
    <figure aria-label={`Picture ${index + 1}`} data-in-view={inView} ref={ref}>
      <img
        alt=""
        height={600}
        loading="lazy"
        src={`/landscapes/${name}.svg`}
        width={960}
      />
      <figcaption>{String(inView)}</figcaption>
    </figure>
  );
}

const status = (count: number, once: boolean) => {
  if (once) return `${count} of ${pictures.length} have been in view`;
  return `${count} of ${pictures.length} ${count === 1 ? "is" : "are"} in view`;
};

const none = pictures.map(() => false);

export default function Demo() {
  const id = useId();
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const map = useRef<HTMLDivElement>(null);
  const [threshold, setThreshold] = useState(0.5);
  const [margin, setMargin] = useState(0);
  const [triggerOnce, setTriggerOnce] = useState(false);
  const [seen, setSeen] = useState(none);

  const onChange = useCallback((index: number, inView: boolean) => {
    setSeen((current) =>
      current.map((was, at) => (at === index ? inView : was)),
    );
  }, []);

  // The map is a scale drawing of the list. Scrolling moves it directly, so
  // the only renders here are the ones the hook causes.
  useEffect(() => {
    if (!root) return;
    const draw = () => {
      const plan = map.current;
      if (!plan) return;
      const share = (pixels: number) =>
        `${(pixels / root.scrollHeight) * 100}%`;
      const place = (element: Element, top: number, height: number) => {
        (element as HTMLElement).style.top = share(top);
        (element as HTMLElement).style.height = share(height);
      };
      const [grown, view, ...items] = plan.children;
      const cards = root.querySelectorAll("figure");
      items.forEach((item, index) => {
        place(item, cards[index].offsetTop, cards[index].offsetHeight);
      });
      place(view, root.scrollTop, root.clientHeight);
      const top = Math.max(0, root.scrollTop - margin);
      const bottom = Math.min(
        root.scrollHeight,
        root.scrollTop + root.clientHeight + margin,
      );
      place(grown, top, bottom - top);
    };
    draw();
    const sizes = new ResizeObserver(draw);
    sizes.observe(root);
    root.addEventListener("scroll", draw, { passive: true });
    return () => {
      sizes.disconnect();
      root.removeEventListener("scroll", draw);
    };
  }, [root, margin]);

  /** New options mean new observers, so every picture starts over. */
  const change = (apply: () => void) => {
    setSeen(none);
    apply();
  };
  const options = {
    root,
    rootMargin: `${margin}px 0px`,
    threshold,
    triggerOnce,
  };
  const summary = status(seen.filter(Boolean).length, triggerOnce);
  // Read out once the list has come to rest, not for every picture that passes.
  const [spoken, setSpoken] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSpoken(summary), 700);
    return () => clearTimeout(timer);
  }, [summary]);
  const key = `${threshold}-${margin}-${triggerOnce}`;

  return (
    <div className="demo">
      <section
        aria-label="Scrollable list of pictures"
        className="demo__list"
        ref={setRoot}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: A labelled custom scroll viewport needs keyboard focus.
        tabIndex={0}
      >
        {pictures.map((name, index) => (
          <Picture
            index={index}
            // biome-ignore lint/suspicious/noArrayIndexKey: The list never changes order.
            key={`${key}-${index}`}
            name={name}
            onChange={onChange}
            options={options}
          />
        ))}
      </section>
      <div aria-hidden="true" className="demo__map" ref={map}>
        <u
          style={{ visibility: margin ? "visible" : "hidden" } as CSSProperties}
        />
        <b />
        {seen.map((inView, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: The list never changes order.
          <i data-in-view={inView} key={index} />
        ))}
      </div>
      <div className="demo__options">
        <label htmlFor={`${id}-threshold`}>
          threshold<span aria-hidden="true">{threshold}</span>
        </label>
        <input
          id={`${id}-threshold`}
          max="1"
          min="0"
          onChange={(event) => {
            const value = Number(event.target.value);
            change(() => setThreshold(value));
          }}
          step="0.25"
          type="range"
          value={threshold}
        />
        <label htmlFor={`${id}-margin`}>
          rootMargin<span aria-hidden="true">{margin}px</span>
        </label>
        <input
          aria-valuetext={`${margin} pixels`}
          id={`${id}-margin`}
          max="300"
          min="0"
          onChange={(event) => {
            const value = Number(event.target.value);
            change(() => setMargin(value));
          }}
          step="50"
          type="range"
          value={margin}
        />
        <label className="demo__once">
          <input
            checked={triggerOnce}
            onChange={(event) => {
              const value = event.target.checked;
              change(() => setTriggerOnce(value));
            }}
            type="checkbox"
          />
          triggerOnce
        </label>
        <p aria-hidden="true">{summary}</p>
        <p aria-live="polite" className="sr-only">
          {spoken}
        </p>
      </div>
    </div>
  );
}
