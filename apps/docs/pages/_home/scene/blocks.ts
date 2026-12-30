import {
  Color,
  type Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type PerspectiveCamera,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Look } from "../../../theme/palette";
import { HIDDEN, type Kit, put } from "./kit";
import { clamp, mix, smooth } from "./math";
import {
  type Block,
  blocks,
  HEIGHT,
  isInView,
  type State,
  WIDTHS,
} from "./page";

const DEPTH = 0.72;
/** Of the edges. The face is flat up to there. */
const ROUND = 0.16;
/** Half an open eye. */
const EYE = { x: 0.09, y: 0.17 };

export interface Life {
  clock: number;
  delta: number;
  /** Where the pointer is, from -1 to 1 in both directions. */
  look: { x: number; y: number };
  /** Without motion: everything goes straight to where it ends up. */
  still: boolean;
  /** Whether they may blink. Not when about to stop, or one stays that way. */
  lively: boolean;
}

const createPeople = () => {
  const slots = new Map<number, number>();
  return blocks.map((block, index) => {
    const slot = slots.get(block.width) ?? 0;
    slots.set(block.width, slot + 1);
    return {
      block,
      index,
      /** Its number in the mesh for its width. */
      slot,
      // Anything uneven will do, as long as it is the same every time.
      odd: (Math.sin(index * 12.9898) * 43758.5453) % 1,
      inView: false,
      /** From asleep to awake, past both ends as it springs. */
      awake: 0,
      speed: 0,
      /** Where the middle of its face is. */
      face: new Vector3(0, 0, -99),
      size: 0,
    };
  });
};
type Person = ReturnType<typeof createPeople>[number];

/** Moves on the spring that wakes them. Returns whether it is still moving. */
const spring = (person: Person, { delta, still }: Life) => {
  const goal = person.inView ? 1 : 0;
  if (still) {
    person.awake = goal;
    person.speed = 0;
    return false;
  }
  for (let step = 0; step < 3; step++) {
    const push = (goal - person.awake) * 210 - person.speed * 13;
    person.speed += (push * delta) / 3;
    person.awake += (person.speed * delta) / 3;
  }
  return Math.abs(person.speed) + Math.abs(goal - person.awake) > 0.01;
};

/** How much of a block is there: the crowd grows in from the middle. */
const presence = ({ crowd, x }: Block, y: number, state: State) => {
  if (Math.abs(y) > (state.crowd > 0 ? 19 : 9)) return 0;
  return crowd ? smooth(0, 0.45, state.crowd - (Math.abs(x) - 2.6) * 0.045) : 1;
};

/** The elements on the page. They sleep until they are in view. */
export const createBlocks = ({ crowd, keep }: Kit) => {
  const skin = keep(new MeshStandardMaterial({ roughness: 0.5 }));
  // A mesh for each width, so that corners stay round.
  const bodies = new Map(
    WIDTHS.map((width) => [
      width as number,
      crowd(
        keep(new RoundedBoxGeometry(width, HEIGHT, DEPTH, 4, ROUND)),
        skin,
        blocks.filter((block) => block.width === width).length,
      ),
    ]),
  );
  const ball = keep(new SphereGeometry(1, 14, 10));
  const ink = keep(new MeshBasicMaterial());
  const eyes = crowd(ball, ink, blocks.length * 2, false);
  const glint = keep(new MeshBasicMaterial({ color: 0xffffff }));
  const glints = crowd(ball, glint, blocks.length * 2, false);
  // Shut eyes and a smile are the same bow, in two sizes.
  const bow = keep(new TorusGeometry(1, 0.2, 6, 16, Math.PI).rotateZ(Math.PI));
  const bows = crowd(bow, ink, blocks.length * 3, false);
  const mouths = crowd(ball, ink, blocks.length, false);

  const people = createPeople();
  const asleep = new Color();
  let colours: Color[] = [];
  const colour = new Color();

  const drawBody = (person: Person, state: State, { clock }: Life) => {
    const { awake, block, face, inView, odd, slot } = person;
    const body = bodies.get(block.width);
    if (!body) return;
    const shown = clamp(awake);
    const y = state.scroll - block.y;
    const size = presence(block, y, state) * mix(0.94, 1, awake);
    const breath = Math.sin(clock * (inView ? 2.2 : 1.1) + odd * 9);
    const deep = mix(0.42, 1, awake);
    const z = mix(0, 0.24, awake) + breath * mix(0.012, 0.03, shown);
    const lean = odd * 0.07 * (1 - awake) + breath * 0.012 * shown;
    person.size = size;
    face.set(block.x, y, z + DEPTH * deep);
    put(
      body,
      slot,
      [block.x, y, z + (DEPTH * deep) / 2],
      size ? [size, size, deep] : HIDDEN,
      [0, 0, lean],
    );
    const own = colours[Math.abs(block.colour) % colours.length];
    body.setColorAt(slot, colour.copy(asleep).lerp(own, shown));
    if (body.instanceColor) body.instanceColor.needsUpdate = true;
  };

  /** Shut while asleep. Awake, they look at the pointer, and blink. */
  const drawEyes = (person: Person, { clock, lively, look }: Life) => {
    const { block, face, index, odd, size } = person;
    const awake = clamp(person.awake);
    const blinks =
      lively && awake > 0.9 && (clock * 0.32 + Math.abs(odd) * 7) % 1 < 0.035;
    const open = blinks ? 0.1 : awake;
    // They stay on the flat part of the face, or they would hang in the air.
    const flat = block.width / 2 - ROUND - EYE.x;
    const gap = Math.min(0.3, flat - 0.06);
    const glance = Math.min(0.12, flat - gap) * look.x * awake;
    const y = face.y + (0.14 + look.y * 0.07 * awake) * size;
    [-gap, gap].forEach((side, eye) => {
      const x = face.x + (side + glance) * size;
      const at = index * 2 + eye;
      put(
        eyes,
        at,
        [x, y, face.z],
        awake > 0.3 ? [EYE.x * size, EYE.y * open * size, 0.006] : HIDDEN,
      );
      put(
        glints,
        at,
        [x + 0.028 * size, y + 0.065 * size, face.z + 0.006],
        open > 0.5 ? [0.03 * size, 0.04 * size, 0.004] : HIDDEN,
      );
      const shut = awake > 0.3 ? 0 : 0.115 * size;
      put(
        bows,
        index * 3 + eye,
        [x, y, face.z],
        [shut, shut * 0.7, shut * 0.25],
      );
    });
  };

  /** A smile that widens as they wake, and a small round mouth while asleep. */
  const drawMouth = ({ awake, face, index, odd, size }: Person, life: Life) => {
    const smile = awake > 0.3 ? 0.17 * awake * size : 0;
    const y = face.y - 0.17 * size;
    put(bows, index * 3 + 2, [face.x, y, face.z], [smile, smile, smile * 0.25]);
    const breath = 1 + 0.25 * Math.sin(life.clock * 1.1 + odd * 9);
    const round = smile ? 0 : 0.05 * breath * size;
    put(
      mouths,
      index,
      [face.x, y - 0.06 * size, face.z],
      [round, round * 1.15, 0.006],
    );
  };

  return {
    setLook(look: Look) {
      asleep.set(look.asleep);
      colours = look.awake.map((value) => new Color(value));
      ink.color.set(look.ink);
    },
    update(state: State, life: Life) {
      let moving = false;
      let inView = 0;
      for (const person of people) {
        const { block } = person;
        person.inView = isInView(block, state);
        if (person.inView) inView++;
        if (spring(person, life)) moving = true;
        drawBody(person, state, life);
        drawEyes(person, life);
        drawMouth(person, life);
      }
      return { inView, moving };
    },
    /**
     * Pushes the one drawn within `reach` pixels of a point, and says whether
     * there was one.
     */
    poke(
      point: { x: number; y: number },
      size: { width: number; height: number },
      camera: PerspectiveCamera,
      table: Matrix4,
      reach = 60,
    ) {
      const spot = new Vector3();
      const nearest = people
        .filter((person) => person.size > 0)
        .map((person) => {
          spot.copy(person.face).applyMatrix4(table).project(camera);
          const x = ((spot.x + 1) / 2) * size.width - point.x;
          const y = ((1 - spot.y) / 2) * size.height - point.y;
          return { person, away: Math.hypot(x, y) };
        })
        .sort((a, b) => a.away - b.away)[0];
      if (!nearest || nearest.away > reach) return false;
      nearest.person.speed += 11;
      return true;
    },
  };
};
