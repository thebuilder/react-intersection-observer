import { ExtrudeGeometry, Mesh, MeshStandardMaterial, Shape } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Look } from "../../../theme/palette";
import { HIDDEN, type Kit, put } from "./kit";
import { clamp, mix, smooth } from "./math";
import { ROW, type State } from "./page";

/** Dashes along each long and each short side. */
const ACROSS = 14;
const DOWN = 8;

/** One corner of the logo's frame, with its elbow at the origin. */
const cornerShape = () => {
  const arm = 0.95;
  const bend = 0.42;
  const half = 0.085;
  const shape = new Shape();
  shape.moveTo(arm, half);
  shape.lineTo(bend, half);
  shape.absarc(bend, -bend, bend + half, Math.PI / 2, Math.PI, false);
  shape.lineTo(-half, -arm);
  shape.absarc(0, -arm, half, Math.PI, Math.PI * 2, false);
  shape.lineTo(half, -bend);
  shape.absarc(bend, -bend, bend - half, Math.PI, Math.PI / 2, true);
  shape.lineTo(arm, -half);
  shape.absarc(arm, 0, half, -Math.PI / 2, Math.PI / 2, false);
  return shape;
};

/** The viewport, and the dashes around what `rootMargin` adds to it. */
export const createFrame = ({ add, crowd, keep }: Kit) => {
  const metal = keep(new MeshStandardMaterial({ roughness: 0.35 }));
  const geometry = keep(
    new ExtrudeGeometry(cornerShape(), {
      depth: 0.16,
      bevelSize: 0.035,
      bevelThickness: 0.035,
      bevelSegments: 3,
      curveSegments: 10,
    }),
  );
  const corners = [
    [-1, 1],
    [1, 1],
    [1, -1],
    [-1, -1],
  ].map(([x, y], index) => {
    const mesh = add(new Mesh(geometry, metal));
    mesh.rotation.z = (-index * Math.PI) / 2;
    return { mesh, x, y };
  });
  const paint = keep(new MeshStandardMaterial({ roughness: 0.4 }));
  const dashes = crowd(
    keep(new RoundedBoxGeometry(0.26, 0.07, 0.07, 2, 0.03)),
    paint,
    (ACROSS + DOWN) * 2,
  );

  const updateDashes = ({ width, height, margin }: State) => {
    const size = clamp(margin / ROW);
    dashes.visible = size > 0.02;
    if (!dashes.visible) return;
    const x = width / 2 + 0.1;
    const y = height / 2 + margin;
    for (const side of [0, 1]) {
      const sign = side ? 1 : -1;
      const first = side * (ACROSS + DOWN);
      for (let index = 0; index < ACROSS; index++) {
        const along = ((index + 0.5) / ACROSS - 0.5) * 2;
        put(
          dashes,
          first + index,
          [along * x, sign * y, 1.4],
          [size, size, size],
        );
      }
      for (let index = 0; index < DOWN; index++) {
        const along = ((index + 0.5) / DOWN - 0.5) * 2;
        put(
          dashes,
          first + ACROSS + index,
          [sign * x, along * y, 1.4],
          size ? [size, size, size] : HIDDEN,
          [0, 0, Math.PI / 2],
        );
      }
    }
  };

  return {
    setLook(look: Look) {
      metal.color.set(look.frame);
      paint.color.set(look.margin);
    },
    /** `intro` opens the frame up from the logo's proportions. */
    update(state: State, intro: number) {
      const bounce = Math.sin(smooth(0.35, 1, intro) * Math.PI) * 0.07;
      const opened = mix(0.35, 1, smooth(0.1, 0.6, intro) + bounce) / 2;
      const size = (1 + state.crowd * 0.8) * smooth(0, 0.3, intro);
      const z = 1.32 + 2 * (1 - smooth(0, 0.75, intro));
      for (const { mesh, x, y } of corners) {
        mesh.position.set(
          x * state.width * opened,
          y * state.height * opened,
          z,
        );
        mesh.scale.setScalar(Math.max(0.001, size));
      }
      updateDashes(state);
    },
  };
};
