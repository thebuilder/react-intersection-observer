/**
 * The scene draws straight to the canvas, so every material ends by converting
 * its linear colour to the canvas colour space.
 */
const OUTPUT = "#include <colorspace_fragment>";

/** How far in view a point on the surface is: 1 inside, fading out at the edge. */
const IN_VIEW = /* glsl */ `
  uniform float uHalf;
  float inView(float y) { return smoothstep(uHalf + .9, uHalf - .1, abs(y)); }
`;

/** Nothing is printed under the page's header. In pixels, from the bottom. */
const BELOW_HEADER = /* glsl */ `
  uniform vec2 uHeader;
  float belowHeader() { return 1. - smoothstep(uHeader.x, uHeader.y, gl_FragCoord.y); }
`;

export const surface = {
  vertex: /* glsl */ `
    varying vec3 vWorld;
    void main() {
      vWorld = position;
      gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
    }
  `,
  fragment: /* glsl */ `
    uniform vec3 uPaper, uLit, uBackground;
    uniform vec2 uLamp;
    varying vec3 vWorld;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 away = vWorld.xy - uLamp;
      vec3 colour = mix(uPaper, uLit, exp(-dot(away, away) * .04));
      float far = max(length(cameraPosition - vWorld) - 14., 0.);
      gl_FragColor = vec4(mix(uBackground, colour, exp(-far * .09)), 1.);
      ${OUTPUT}
      // Less than one step of noise, so the falloff does not show bands.
      gl_FragColor.rgb += (hash(gl_FragCoord.xy) - .5) / 128.;
    }
  `,
};

export const type = {
  vertex: /* glsl */ `
    ${IN_VIEW}
    uniform float uAt, uLift, uShadow;
    uniform vec2 uMiddle;
    uniform vec4 uBox; // left, width, height
    varying vec2 vUv;
    varying float vInView;
    void main() {
      vUv = uv;
      vec3 world = vec3(uBox.x + uv.x * uBox.y, uAt + position.y * uBox.z, .02);
      vInView = inView(world.y);
      if (uShadow > .5) {
        world.xy += vec2(.16, -.26) * uLift;
        world.z = .012;
      } else {
        // Lift towards the eye, so the word grows about its own centre and
        // stays in its place on the line.
        world.xy += (cameraPosition.xy - vec2(uMiddle.x, uAt)) * uLift / cameraPosition.z;
        world.z += uLift;
      }
      gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
    }
  `,
  fragment: /* glsl */ `
    ${BELOW_HEADER}
    uniform sampler2D uMap;
    uniform vec4 uCut;
    uniform vec2 uSheet;
    uniform vec3 uColumns; // first column, columns per strip width, line length
    uniform vec3 uCaret;
    uniform float uRest, uOn, uTyped, uShowCaret;
    varying vec2 vUv;
    varying float vInView;
    void main() {
      if (vInView <= .02) discard;
      vec2 at = vec2(uCut.x + vUv.x * uCut.z, uCut.y + (1. - vUv.y) * uCut.w) / uSheet;
      vec4 ink = texture2D(uMap, vec2(at.x, 1. - at.y));
      float column = uColumns.x + vUv.x * uColumns.y;
      float head = floor(uTyped * (uColumns.z + 1.));
      float typed = step(column, head);
      float caret = uShowCaret * (1. - typed) * step(column, head + 1.)
        * step(.001, uTyped) * step(uTyped, .999)
        * step(.16, vUv.y) * step(vUv.y, .84);
      vec3 colour = mix(ink.rgb / max(ink.a, .001), uCaret, caret);
      float alpha = max(ink.a * typed * mix(uRest, 1., uOn), caret * uOn);
      gl_FragColor = vec4(colour, alpha * smoothstep(.02, .7, vInView) * belowHeader());
      ${OUTPUT}
    }
  `,
  shadow: /* glsl */ `
    ${BELOW_HEADER}
    uniform sampler2D uMap;
    uniform vec4 uCut;
    uniform vec2 uSheet;
    uniform float uLift, uDark, uPixels;
    varying vec2 vUv;
    varying float vInView;
    void main() {
      vec2 middle = vec2(uCut.x + vUv.x * uCut.z, uCut.y + (1. - vUv.y) * uCut.w);
      vec2 reach = vec2(.225, .09) * uPixels * uLift + vec2(.013, .005) * uPixels;
      vec2 low = uCut.xy + 6., high = uCut.xy + uCut.zw - 6.;
      float shade = 0.;
      for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) {
        vec2 at = clamp(middle + vec2(float(i), float(j)) * reach, low, high) / uSheet;
        shade += texture2D(uMap, vec2(at.x, 1. - at.y), 2.).a;
      }
      float edge = smoothstep(0., .12, vUv.y) * smoothstep(1., .88, vUv.y);
      gl_FragColor = vec4(0., 0., .02,
        shade / 25. * edge * smoothstep(0., .2, uLift) * mix(.26, .95, uDark) * vInView * belowHeader());
      ${OUTPUT}
    }
  `,
};

export const photo = {
  vertex: /* glsl */ `
    ${IN_VIEW}
    uniform float uAt, uLift, uX, uShadow;
    varying vec2 vUv;
    varying float vInView;
    void main() {
      vUv = uv;
      vec3 world = uShadow > .5
        ? vec3(uX + position.x * 3.71 + uLift * .18, uAt + position.y * 2.35 - uLift * .34, .03)
        : vec3(uX + position.x * 3.2, uAt + position.y * 2.03, uLift + .04);
      vInView = inView(world.y);
      gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
    }
  `,
  fragment: /* glsl */ `
    ${BELOW_HEADER}
    uniform sampler2D uMap;
    uniform float uOpen, uDark, uShadow;
    varying vec2 vUv;
    varying float vInView;
    void main() {
      if (uShadow > .5) {
        vec2 edge = min(vUv, 1. - vUv);
        float shade = smoothstep(0., .16, edge.x) * smoothstep(0., .22, edge.y);
        gl_FragColor = vec4(0., 0., .02, shade * uOpen * mix(.34, .85, uDark) * vInView * belowHeader());
      } else {
        // Uncovered from the top down, the way an image paints as it loads.
        if (vUv.y < 1. - uOpen || vInView < .01) discard;
        gl_FragColor = vec4(texture2D(uMap, vUv).rgb, smoothstep(0., .7, vInView) * belowHeader());
      }
      ${OUTPUT}
    }
  `,
};

/** The posts in the last beat. Each instance is x, y, face and how high it rises. */
export const posts = {
  vertex: /* glsl */ `
    attribute vec4 aPost;
    uniform float uScroll, uHalf, uShadow, uFog;
    varying vec2 vUv, vFace;
    varying float vOn, vFog;
    void main() {
      float y = uScroll - aPost.y;
      vOn = smoothstep(uHalf + .5, uHalf - .7, abs(y) + aPost.w * .7);
      float rise = vOn * (.22 + aPost.w * aPost.w * .9);
      vec3 world = uShadow > .5
        ? vec3(aPost.x + rise * .2, y - rise * .36, .012) + position * vec3(1.16, 1.22, 1.)
        : vec3(aPost.x, y, .02 + rise) + position;
      vFace = uv;
      vUv = (vec2(mod(aPost.z, 4.), 1. - floor(aPost.z / 4.)) + uv) / vec2(4., 2.);
      vec4 seen = viewMatrix * vec4(world, 1.);
      vFog = exp(-max(-seen.z - uFog, 0.) * .085);
      gl_Position = projectionMatrix * seen;
    }
  `,
  fragment: /* glsl */ `
    uniform sampler2D uMap;
    uniform vec3 uAccent, uBackground;
    uniform float uDark, uShow, uShadow;
    varying vec2 vUv, vFace;
    varying float vOn, vFog;
    void main() {
      float alpha = uShow * vFog;
      if (uShadow > .5) {
        vec2 edge = min(vFace, 1. - vFace);
        float shade = smoothstep(0., .16, edge.x) * smoothstep(0., .22, edge.y);
        gl_FragColor = vec4(0., 0., .02, shade * mix(.26, .8, uDark) * vOn * alpha);
      } else {
        vec3 face = texture2D(uMap, vUv).rgb;
        float grey = dot(face, vec3(.3, .5, .2));
        vec3 resting = mix(uBackground, uAccent, .12 + .24 * grey);
        gl_FragColor = vec4(mix(resting, face, vOn), alpha * mix(.75, 1., vOn));
        if (gl_FragColor.a < .01) discard;
      }
      ${OUTPUT}
    }
  `,
};
