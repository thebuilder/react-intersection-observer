import { useEffect } from "react";

const bars = [38, 52, 47, 68, 61, 84, 92];

/** Kept in its own file, so the recipe demo really downloads it on demand. */
export default function DemoChart({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady]);

  return (
    <div
      aria-label="A bar chart that rises through the week"
      className="example__chart"
      role="img"
    >
      {bars.map((height) => (
        <span key={height} style={{ height: `${height}%` }} />
      ))}
    </div>
  );
}
