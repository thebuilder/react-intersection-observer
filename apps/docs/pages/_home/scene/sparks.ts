import { MeshStandardMaterial, SphereGeometry, Vector3 } from "three";
import type { Look } from "../../../theme/palette";
import { HIDDEN, type Kit, put } from "./kit";

/** Most of what is in the air at once, and how long each is, in seconds. */
const MOST = 14;
const LASTS = 1.1;

/** What `record(id)` throws up. */
export const createSparks = ({ crowd, keep }: Kit) => {
  const material = keep(new MeshStandardMaterial({ roughness: 0.3 }));
  const mesh = crowd(keep(new SphereGeometry(1, 14, 10)), material, MOST);
  const sparks = Array.from({ length: MOST }, () => ({
    age: LASTS,
    from: new Vector3(),
    side: 0,
  }));
  let next = 0;
  return {
    setLook: (look: Look) => void material.color.set(look.spark),
    throw(x: number, y: number, side: number) {
      const spark = sparks[next++ % MOST];
      spark.age = 0;
      spark.from.set(x, y, 1.2);
      spark.side = side;
    },
    /** Returns whether any are still in the air. */
    update(delta: number) {
      sparks.forEach((spark, index) => {
        spark.age += delta;
        const t = Math.min(1, spark.age / LASTS);
        const size = Math.sin(Math.PI * Math.sqrt(t)) * 0.17;
        put(
          mesh,
          index,
          [
            spark.from.x + spark.side * t * 1.6,
            spark.from.y + t * 2.1 - t * t * 0.9,
            spark.from.z + t * 2.2,
          ],
          t < 1 ? [size, size, size] : HIDDEN,
        );
      });
      return sparks.some(({ age }) => age < LASTS);
    },
  };
};
