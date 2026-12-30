import { useState } from "react";
import { useInView } from "react-intersection-observer";
import "./demo.css";
import RecipeDemo, { type Recipe } from "./RecipeDemo";

export const client = "load";

const thresholds = [0, 0.5, 1] as const;
const before = ["Atlas", "Beacon", "Current", "Drift", "Ember", "Field"];
const after = ["Glow", "Harbor", "Inlet", "Juniper"];

export default function ObserverDemo({ recipe }: { recipe?: Recipe }) {
  return recipe ? <RecipeDemo recipe={recipe} /> : <LiveObserverDemo />;
}

function LiveObserverDemo() {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [threshold, setThreshold] = useState<(typeof thresholds)[number]>(0.5);
  const { entry, inView, ref } = useInView({ root, threshold });

  return (
    <section
      aria-label="Interactive intersection observer demo"
      className="example not-prose"
    >
      <p className="example__intro">
        <strong>Scroll the list until the card is in view</strong>
        <span className="example__note">
          The list is the root, so only what it shows counts.
        </span>
      </p>
      <div className="example__columns">
        <section
          aria-label="Scrollable list with the observed card in it"
          className="example__view example__view--tall"
          ref={setRoot}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: A labelled custom scroll viewport needs keyboard focus.
          tabIndex={0}
        >
          <Rows items={before} />
          <article
            className="example__card example__card--target"
            data-in-view={inView}
            ref={ref}
          >
            <strong>{inView ? "In view" : "Waiting"}</strong>
            <span className="example__note">This card has the ref.</span>
          </article>
          <Rows items={after} />
        </section>

        <div className="example__side">
          <fieldset>
            <legend>threshold</legend>
            <div className="example__choices">
              {thresholds.map((value) => (
                <button
                  aria-label={`Trigger when ${value === 0 ? "any part" : `${value * 100}%`} of the card is visible`}
                  aria-pressed={threshold === value}
                  key={value}
                  onClick={() => setThreshold(value)}
                  type="button"
                >
                  {value}
                </button>
              ))}
            </div>
          </fieldset>
          <dl className="example__values">
            <dt>inView</dt>
            <dd aria-live="polite">{String(inView)}</dd>
            <dt>intersectionRatio</dt>
            <dd>{entry?.intersectionRatio.toFixed(2) ?? "undefined"}</dd>
          </dl>
          <p className="example__note">
            The ratio comes with the observer&apos;s last update, so it
            doesn&apos;t follow every scroll.
          </p>
        </div>
      </div>
    </section>
  );
}

function Rows({ items }: { items: string[] }) {
  return (
    <ul className="example__rows">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
