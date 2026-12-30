import {
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { looks, type Mode } from "../../../theme/palette";
import { createBlocks, type Life } from "./blocks";
import { createFrame } from "./frame";
import { createKit, type Disposable } from "./kit";
import { clamp, mix, smooth, track } from "./math";
import {
  countRecorded,
  blocks as elements,
  ROW,
  type State,
  stateAt,
} from "./page";
import { createSparks } from "./sparks";

/** The part of the canvas that is clear of words, in CSS pixels. */
export interface Stage {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Moment extends Life {
  /** Where the story is, in beats. */
  at: number;
  /** From 0, before anything has turned up, to 1. */
  intro: number;
}

interface Options {
  canvas: HTMLCanvasElement;
  mode: Mode;
}

const FIELD_OF_VIEW = 34;
/** How the page is turned at each beat: around x, y and z. */
const TURNS = [
  [-0.3, -0.5, 0.07],
  [-0.24, 0.5, -0.06],
  [-0.2, -0.56, 0.05],
  [-0.34, 0.52, -0.07],
  [-0.62, -0.42, 0.1],
] as const;
const turnAt = (axis: 0 | 1 | 2, at: number) =>
  track(
    TURNS.map((turns, beat) => [beat, turns[axis]] as const),
    at,
  );

const createLights = (scene: Scene) => {
  const sky = new HemisphereLight(0xffffff);
  const sun = new DirectionalLight(0xffffff);
  sun.position.set(-5, 8, 13);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.03;
  scene.add(sky, sun);
  return {
    sky,
    sun,
    /** Shadows are sharpest when the light covers no more than it has to. */
    cover(reach: number) {
      const { camera } = sun.shadow;
      if (camera.right === reach) return;
      Object.assign(camera, { left: -reach, right: reach });
      Object.assign(camera, { top: reach, bottom: -reach, far: 60 });
      camera.updateProjectionMatrix();
    },
  };
};

/**
 * A page of blocks behind a viewport. The frame is the one from the logo, and
 * the blocks sleep until they are in view.
 */
export async function createWorld(options: Options) {
  const disposables: Disposable[] = [];
  try {
    return await assemble(options, disposables);
  } catch (error) {
    for (const item of disposables) item.dispose();
    throw error;
  }
}

async function assemble({ canvas, mode }: Options, disposables: Disposable[]) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.shadowMap.enabled = true;
  const scene = new Scene();
  const background = new Color();
  scene.background = background;
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 90);
  const lights = createLights(scene);
  /** Everything stands on the page, and turns with it. */
  const table = new Group();
  scene.add(table);
  disposables.push(renderer, lights.sun);

  const kit = createKit(table, disposables);
  const paper = kit.keep(new MeshStandardMaterial({ roughness: 0.9 }));
  const sheet = kit.add(
    new Mesh(kit.keep(new RoundedBoxGeometry(4, 90, 0.3, 3, 0.14)), paper),
  );
  const frame = createFrame(kit);
  const blocks = createBlocks(kit);
  const sparks = createSparks(kit);

  const setMode = (now: Mode) => {
    const look = looks[now];
    background.set(look.background);
    paper.color.set(look.paper);
    lights.sky.groundColor.set(look.ground);
    lights.sky.intensity = look.sky;
    lights.sun.intensity = look.sun;
    for (const part of [frame, blocks, sparks]) part.setLook(look);
  };
  setMode(mode);

  const size = { width: 1, height: 1 };
  let stage: Stage = { x: 0, y: 0, width: 1, height: 1 };
  /** What the page's words report about the scene. */
  const report = { recorded: 0, inView: 0, total: elements.length };

  /** As close as fits the frame, and what is around it, in the clear part. */
  const aim = ({ crowd, margin }: State) => {
    const roomy = stage.width > 600;
    const high = mix(stage.height < 400 ? 4.7 : 4.1, 5.9, clamp(margin / ROW));
    const unit = Math.min(stage.width / (roomy ? 6.3 : 6), stage.height / high);
    const scale = unit * mix(1, roomy ? 0.5 : 0.45, crowd);
    const { width, height } = size;
    camera.position.z =
      height / scale / (2 * Math.tan((FIELD_OF_VIEW * Math.PI) / 360));
    camera.setViewOffset(
      width,
      height,
      width / 2 - stage.x - stage.width / 2,
      height / 2 - stage.y - stage.height / 2,
      width,
      height,
    );
  };

  await renderer.compileAsync(scene, camera);

  return {
    report,
    setMode,
    resize(width: number, height: number, ratio: number, clear: Stage) {
      Object.assign(size, { width, height });
      stage = clear;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    /** Pushes the block at a point of the canvas, and says if there was one. */
    poke: (x: number, y: number) =>
      blocks.poke({ x, y }, size, camera, table.matrixWorld),
    /** Draws a frame. Returns whether anything is still on the move. */
    render({ at, intro, ...life }: Moment) {
      const state = stateAt(at);
      // The page scrolls into the frame as the scene starts.
      const below = (1 - smooth(0, 0.75, intro)) ** 2;
      state.scroll -= below * 11;

      const counting = at > 2.35 && at < 3.4 && !life.still;
      const { inView, moving } = blocks.update(state, life, (block, y, odd) => {
        if (counting && !block.crowd) sparks.throw(block.x, y, odd);
      });
      const flying = sparks.update(life.delta);
      frame.update(state, intro);
      sheet.position.set(0, below * -60, -0.15);
      sheet.scale.x = 1 + smooth(0, 0.7, state.crowd) * 4.9;
      table.rotation.set(
        turnAt(0, at) - life.look.y * 0.05,
        turnAt(1, at) + life.look.x * 0.08 + Math.sin(life.clock * 0.3) * 0.02,
        turnAt(2, at),
      );
      aim(state);
      lights.cover(mix(9, 20, state.crowd));

      report.inView = inView;
      report.recorded = Math.max(
        at > 2.4 ? report.recorded : 0,
        countRecorded(state.scroll),
      );
      renderer.render(scene, camera);
      return moving || flying;
    },
    dispose() {
      for (const item of disposables) item.dispose();
      // Browsers only allow a few contexts, so give this one back right away.
      if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
    },
  };
}

export type World = Awaited<ReturnType<typeof createWorld>>;
