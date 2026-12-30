import {
  CanvasTexture,
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from "three";
import { type Palette, palettes } from "../../../theme/palette";
import { cardSnippets, narrow, wide } from "./file";
import { mix, path, smooth, track } from "./math";
import * as shaders from "./shaders";
import { measure, pack, printStrips, typeset } from "./type";

/** Scroll progress at which each beat comes to rest. */
export const stops = [0, 0.28, 0.55, 0.8, 1] as const;
const LAST = stops.length - 1;

/** The last beat shows its code first, and then what the code puts on the page. */
const POSTS = 0.88;

/** Where the scene stands without motion: on a beat, or on the last one's code. */
export const standingAt = (beat: number) =>
  beat > 3.25 && beat < 3.65 ? POSTS : stops[Math.round(beat)];

/** The left edge of the code, in world units. */
const LEFT = -4.03;
const FIELD_OF_VIEW = 30;
const SPREAD = 2 * Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
/** Under this ratio the camera frames the narrow file. */
export const isTall = (width: number, height: number) => width / height < 0.9;

export type Mode = "dark" | "light";
export interface Pictures {
  coast: CanvasImageSource;
  alps: CanvasImageSource;
  dunes: CanvasImageSource;
  forest: CanvasImageSource;
}

interface Disposable {
  dispose(): void;
}

interface Options {
  canvas: HTMLCanvasElement;
  font: string;
  mode: Mode;
  pictures: Pictures;
  tall: boolean;
}

/** Lets the page breathe between the slow steps of setting up. */
const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const paint = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas is not available");
  return context;
};

/** How far `progress` is from a beat: 0 at rest on it, 1 at the next one over. */
const distance = (progress: number, beat: number) => {
  const here = stops[beat];
  const before = stops[beat - 1] ?? -1;
  const after = stops[beat + 1] ?? 2;
  return progress < here
    ? (here - progress) / (here - before)
    : (progress - here) / (after - here);
};

/**
 * One file of code on one flat surface, with the camera close to it. What is in
 * view is lit and typed; what matters in each beat lifts towards the reader.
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

async function assemble(
  { canvas, font, mode, pictures, tall }: Options,
  disposables: Disposable[],
) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false });
  disposables.push(renderer);
  const scene = new Scene();
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 120);
  const keep = <T extends Disposable>(item: T) => {
    disposables.push(item);
    return item;
  };

  const background = new Color();
  scene.background = background;
  const shared = {
    uAccent: { value: new Color() },
    uBackground: { value: background },
    uCaret: { value: new Color() },
    uDark: { value: 1 },
    uHalf: { value: 2.4 },
    uHeader: { value: new Vector2() },
    uLamp: { value: new Vector2() },
    uLit: { value: new Color() },
    uPaper: { value: new Color() },
    uRest: { value: 0.2 },
    uScroll: { value: 0 },
    uShow: { value: 0 },
  };

  const texture = (context: CanvasRenderingContext2D) => {
    const map = keep(new CanvasTexture(context.canvas));
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return map;
  };
  const add = (mesh: Mesh, order: number) => {
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  };

  /* The surface */
  add(
    new Mesh(
      keep(new PlaneGeometry(160, 160)),
      keep(
        new ShaderMaterial({
          uniforms: shared,
          vertexShader: shaders.surface.vertex,
          fragmentShader: shaders.surface.fragment,
        }),
      ),
    ),
    0,
  );

  /* The code */
  const pixels = tall ? 52 : 60;
  const set = typeset(tall ? narrow : wide, tall);
  const { beats } = set;
  const packed = pack(set.strips, pixels);
  const sheet = paint(packed.width, packed.height);
  const sheetMap = texture(sheet);
  const quad = keep(new PlaneGeometry(1, 1));

  const lines = packed.strips.map((strip) => {
    const box = measure(strip, pixels);
    const uniforms = {
      ...shared,
      uAt: { value: 0 },
      uBox: { value: new Vector4(LEFT + box.left, box.width, box.height, 0) },
      uColumns: {
        value: new Vector3(
          strip.first - box.pad,
          strip.columns + box.pad * 2,
          strip.length,
        ),
      },
      uCut: {
        value: new Vector4(
          strip.cut.x,
          strip.cut.y,
          strip.cut.width,
          strip.cut.height,
        ),
      },
      uLift: { value: 0 },
      uMap: { value: sheetMap },
      uMiddle: { value: new Vector2(LEFT + strip.middle, 0) },
      uOn: { value: 1 },
      uPixels: { value: pixels },
      uSheet: { value: new Vector2(packed.width, packed.height) },
      uShowCaret: {
        value: strip.kind === "line" || strip.kind === "heading" ? 1 : 0,
      },
      uTyped: { value: 1 },
    };
    const material = (shadow: boolean) =>
      keep(
        new ShaderMaterial({
          uniforms: { ...uniforms, uShadow: { value: shadow ? 1 : 0 } },
          transparent: true,
          depthWrite: false,
          vertexShader: shaders.type.vertex,
          fragmentShader: shadow ? shaders.type.shadow : shaders.type.fragment,
        }),
      );
    const lifts = strip.kind === "+" || strip.kind === "heading";
    const face = add(new Mesh(quad, material(false)), lifts ? 4 : 2);
    const shade = lifts ? add(new Mesh(quad, material(true)), 1) : undefined;
    return { strip, uniforms, face, shade };
  });

  /* The image that <InView> puts on the page */
  const print = paint(1200, 760);
  print.drawImage(pictures.coast, 0, 0, 1200, 760);
  const printMap = texture(print);
  const shotUniforms = {
    ...shared,
    uAt: { value: 0 },
    uLift: { value: 0 },
    uMap: { value: printMap },
    uOpen: { value: 0 },
    uX: { value: tall ? -0.55 : 1.55 },
  };
  const shot = [true, false].map((shadow) =>
    add(
      new Mesh(
        quad,
        keep(
          new ShaderMaterial({
            uniforms: { ...shotUniforms, uShadow: { value: shadow ? 1 : 0 } },
            transparent: true,
            depthWrite: false,
            vertexShader: shaders.photo.vertex,
            fragmentShader: shaders.photo.fragment,
          }),
        ),
      ),
      shadow ? 5 : 6,
    ),
  );

  /* {posts.map()} */
  const card = { width: tall ? 320 : 512, height: tall ? 206 : 330 };
  const album = paint(card.width * 4, card.height * 2);
  const albumMap = texture(album);
  const columns = tall ? 9 : 17;
  const firstRow = beats[LAST].bottom + 0.75;
  const places: number[] = [];
  for (let row = 0; row < 64; row++) {
    for (let column = 0; column < columns; column++) {
      places.push(
        tall ? (column - (columns - 1) / 2) * 1.14 : -1.5 + column * 1.14,
        firstRow + row * 0.8,
        (row * 3 + column * 5 + ((row * column) % 3)) % 8,
        ((row * 7 + column * 13) % 10) / 10,
      );
    }
  }
  const plane = keep(new PlaneGeometry(1.02, 0.66));
  const crowd = keep(new InstancedBufferGeometry());
  crowd.index = plane.index;
  crowd.setAttribute("position", plane.getAttribute("position"));
  crowd.setAttribute("uv", plane.getAttribute("uv"));
  crowd.setAttribute(
    "aPost",
    new InstancedBufferAttribute(new Float32Array(places), 4),
  );
  crowd.instanceCount = places.length / 4;
  const posts = [true, false].map((shadow) =>
    add(
      new Mesh(
        crowd,
        keep(
          new ShaderMaterial({
            uniforms: {
              ...shared,
              uFog: { value: tall ? 24 : 15 },
              uMap: { value: albumMap },
              uShadow: { value: shadow ? 1 : 0 },
            },
            transparent: true,
            depthWrite: !shadow,
            vertexShader: shaders.posts.vertex,
            fragmentShader: shaders.posts.fragment,
          }),
        ),
      ),
      shadow ? 7 : 8,
    ),
  );

  const paintAlbum = (palette: Palette) => {
    const { width, height } = card;
    const { code } = palette;
    const faces = [
      pictures.coast,
      cardSnippets[0],
      pictures.alps,
      pictures.dunes,
      cardSnippets[1],
      pictures.forest,
      cardSnippets[2],
      pictures.coast,
    ];
    faces.forEach((face, index) => {
      const x = (index % 4) * width;
      const y = Math.floor(index / 4) * height;
      if (!Array.isArray(face)) {
        album.drawImage(face as CanvasImageSource, x, y, width, height);
        return;
      }
      const size = height * 0.064;
      album.fillStyle = palette.panel;
      album.fillRect(x, y, width, height);
      album.font = `500 ${size}px ${font}`;
      album.textBaseline = "alphabetic";
      (face as (typeof cardSnippets)[number]).forEach((line, row) => {
        let left = x + height * 0.1;
        for (const [kind, text] of line) {
          album.fillStyle = {
            t: code.text,
            k: code.keyword,
            f: code.call,
            n: code.value,
            v: code.value,
            "+": code.value,
            "-": code.text,
          }[kind];
          album.fillText(text, left, y + height * 0.2 + row * size * 1.9);
          left += album.measureText(text).width;
        }
      });
    });
    albumMap.needsUpdate = true;
  };

  const setMode = (next: Mode) => {
    const palette = palettes[next];
    background.set(palette.background);
    shared.uPaper.value.set(palette.background);
    shared.uLit.value.set(palette.lit);
    shared.uAccent.value.set(palette.accent);
    shared.uCaret.value.set(
      palette.dark ? palette.code.call : palette.code.keyword,
    );
    shared.uDark.value = palette.dark ? 1 : 0;
    // On a phone the page's own words sit over the lines that are not in play.
    shared.uRest.value = tall ? 0 : palette.dark ? 0.2 : 0.3;
    printStrips(sheet, packed.strips, { pixels, font, palette });
    sheetMap.needsUpdate = true;
    paintAlbum(palette);
  };
  await pause();
  setMode(mode);
  await pause();
  await renderer.compileAsync(scene, camera);
  await pause();
  renderer.initTexture(sheetMap);
  await pause();
  renderer.initTexture(albumMap);
  await pause();
  renderer.initTexture(printMap);

  const size = { width: 1, height: 1, aspect: 1 };
  const target = new Vector3();
  const eye = new Vector3();
  const edge = new Vector3();

  const updateLine = (
    { strip, uniforms, face, shade }: (typeof lines)[number],
    {
      progress,
      scroll,
      half,
    }: { progress: number; scroll: number; half: number },
  ) => {
    const at = scroll - strip.y;
    const away = distance(progress, strip.beat);
    const passed = progress > stops[strip.beat];
    const on =
      strip.beat === LAST
        ? smooth(0.83, 0.855, progress) *
          (tall ? 1 - smooth(0.9, 0.94, progress) : 1)
        : 1 - smooth(0.4, 0.72, away);
    const arrived =
      progress >= stops[strip.beat] ? 1 : 1 - smooth(0.04, 0.34, away);
    const entry = strip.kind === "heading" ? 1.1 : 0.7;
    let lift = 0;
    if (strip.kind === "+") {
      lift = 0.38 * arrived * (1 - smooth(0.2, 0.55, passed ? away : 0));
    } else if (strip.kind === "heading") {
      lift = 0.16 * on;
    }
    uniforms.uAt.value = at;
    uniforms.uLift.value = lift;
    uniforms.uOn.value = strip.kind === "-" ? on * (1 - 0.38 * arrived) : on;
    uniforms.uTyped.value =
      strip.beat === 0 ? 1 : smooth(-half - 0.2, -half + entry, at);
    face.visible = Math.abs(at) < half + 1.5 && !(tall && on === 0);
    if (shade) shade.visible = face.visible && lift > 0.01;
  };

  const updateShot = (progress: number, scroll: number) => {
    const beat = beats[2];
    const away = distance(progress, 2);
    const passed = progress > stops[2];
    const open = passed ? 1 : 1 - smooth(0.12, 0.5, away);
    const gone = passed ? smooth(0.35, 0.75, away) : 0;
    const below = tall ? (beat.bottom - beat.top) / 2 + 1.25 : 1.86;
    shotUniforms.uAt.value = scroll - (beat.middle + below);
    shotUniforms.uOpen.value = open * (1 - gone);
    shotUniforms.uLift.value = mix(0.1, 1.15, open) * (1 - gone * 0.8);
    for (const mesh of shot) mesh.visible = shotUniforms.uOpen.value > 0.01;
  };

  return {
    tall,
    /** Where the code starts on screen, in CSS pixels. The copy lines up with it. */
    lead: 0,
    setMode,
    resize(width: number, height: number, ratio: number) {
      Object.assign(size, { width, height, aspect: width / height });
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      const top = (height - 70) * ratio;
      shared.uHeader.value.set(top, top + 20 * ratio);
      camera.aspect = size.aspect;
      camera.updateProjectionMatrix();
    },
    /** `drift` and `hand` move the camera a little: by itself, and with the pointer. */
    render(
      progress: number,
      drift: readonly [number, number],
      hand: { x: number; y: number },
    ) {
      const end = smooth(POSTS, 1, progress);
      // How far back the camera has to be for 26 characters to fit across.
      const back = tall ? Math.max(6 / size.aspect, 11.4) / SPREAD : 0;
      const reach = tall ? back * SPREAD : 6;
      const half = mix(tall ? reach / 2 : 2.7, tall ? 4.4 : 4.6, end);

      // A phone rests with the first line just under the header, a wide screen
      // with the beat a little above the middle.
      const rest = (beat: number) =>
        tall
          ? beats[beat].top + reach / 2 - 0.98 * Math.max(1, reach / 12.8)
          : beats[beat].middle + (beat === 2 ? 0.25 : 0.5);
      const scroll = track(
        [
          [stops[0], rest(0)],
          [stops[1], rest(1)],
          [stops[2], rest(2)],
          [stops[3], rest(3)],
          [POSTS, rest(LAST) + (tall ? 0 : 0.35)],
          [stops[4], firstRow + (tall ? 1.1 : 13)],
        ],
        progress,
      );

      shared.uHalf.value = half;
      shared.uScroll.value = scroll;
      shared.uShow.value = smooth(0.83, 0.88, progress);
      for (const mesh of posts) mesh.visible = progress > 0.83;
      for (const line of lines) updateLine(line, { progress, scroll, half });
      updateShot(progress, scroll);

      if (tall) {
        const distanceBack = mix(back, 21, end);
        target.set(mix(-1.32, 0, end), mix(0, 3.2, end), 0);
        eye
          .set(
            ...path(
              [
                [0, [-0.16, -0.1, 1]],
                [0.14, [0.1, 0.1, 1.08]],
                [0.28, [0.2, -0.12, 1]],
                [0.42, [-0.1, 0.1, 1.08]],
                [0.55, [-0.2, -0.08, 1]],
                [0.8, [0.18, 0.12, 1]],
                [POSTS, [-0.16, -0.1, 1]],
                [1, [0.16, -0.62, 0.86]],
              ],
              progress,
            ),
          )
          .multiplyScalar(distanceBack);
      } else {
        target.set(
          ...path(
            [
              [0, [-0.35, 0, 0]],
              [0.28, [0.1, 0, 0]],
              [0.55, [-0.25, 0, 0]],
              [0.8, [0.1, 0, 0]],
              [POSTS, [-0.3, 0, 0]],
              [1, [0.4, 0.9, 0]],
            ],
            progress,
          ),
        );
        if (size.height < 480) {
          // A phone on its side: code to the left, the page's words to the right.
          target.x += 1.7 * (1 - end);
          target.y += 0.42 * (1 - end);
        }
        eye.set(
          ...path(
            [
              [0, [-3.7, -1.9, 10.4]],
              [0.14, [-0.2, 0.4, 11.6]],
              [0.28, [3.9, -1.7, 10.2]],
              [0.42, [0.4, 0.8, 11.6]],
              [0.55, [-4.8, -1.1, 10.9]],
              [0.68, [0, 1, 11.6]],
              [0.8, [3.9, 1.9, 10.1]],
              [POSTS, [-3.6, -1.6, 10.8]],
              [1, [-9.2, -10.6, 8.6]],
            ],
            progress,
          ),
        );
      }
      eye.x += drift[0] + hand.x * 0.35;
      eye.y += drift[1] + hand.y * 0.22;
      if (tall) eye.add(target);
      else
        eye
          .sub(target)
          .multiplyScalar(Math.max(1, 1.5 / size.aspect))
          .add(target);

      camera.position.copy(eye);
      camera.up.set(
        track(
          [
            [0, 0.035],
            [0.28, -0.03],
            [0.55, 0.045],
            [0.8, -0.04],
            [1, 0],
          ],
          progress,
        ),
        1,
        0,
      );
      camera.lookAt(target);
      camera.updateMatrixWorld();
      edge.set(LEFT, -1.7, 0).project(camera);
      this.lead = ((edge.x + 1) / 2) * size.width;
      shared.uLamp.value.set(-1.5 + hand.x * 3, 1 + hand.y * 2);
      renderer.render(scene, camera);
    },
    dispose() {
      for (const item of disposables) item.dispose();
      // Browsers only allow a few contexts, so give this one back right away.
      if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
    },
  };
}

export type World = Awaited<ReturnType<typeof createWorld>>;
