// The view and its reflections share a sky in world directions. The low deck has
// a height in metres, so it joins the view only once the distance to each surface is known.
import {
  BufferGeometry,
  CubeCamera,
  DataTexture,
  DirectionalLight,
  Float32BufferAttribute,
  HalfFloatType,
  LinearFilter,
  Mesh,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLCubeRenderTarget,
  type Object3D,
  type PerspectiveCamera,
  type Texture,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from "three";
import { HOUR } from "./hour.ts";
import { PHOTO_SKIES, type PhotoSky } from "./photosky.ts";

/**
 * The kind of sky.
 *
 * @example
 * ```ts
 * import type { Weather } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * const weather: Weather = "clouds";
 * ```
 */
export type Weather = "clear" | "clouds" | "low" | "overcast";

/**
 * A time of day by name.
 *
 * @example
 * ```ts
 * import type { Time } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * const time: Time = "dusk";
 * ```
 */
export type Time = "day" | "golden" | "dusk" | "night";

/**
 * Every kind of sky, in the order to offer them.
 *
 * @example
 * ```ts
 * import { WEATHERS } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * console.log(WEATHERS.join(" "));
 * ```
 */
export const WEATHERS: readonly Weather[] = ["clear", "clouds", "low", "overcast"];

/**
 * Every time of day, in the order to offer them.
 *
 * @example
 * ```ts
 * import { TIMES } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * console.log(TIMES.join(" "));
 * ```
 */
export const TIMES: readonly Time[] = ["day", "golden", "dusk", "night"];

/**
 * The hour of the day, 0 to 24, that each name stands for.
 *
 * @example
 * ```ts
 * import { HOURS } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * console.log(HOURS.dusk);
 * ```
 */
export const HOURS: Readonly<Record<Time, number>> = { day: 10, golden: 17.4, dusk: 18.25, night: 22 };

/**
 * Which sky: the weather, the hour, the lamps and how brightly it is developed.
 *
 * @example
 * ```ts
 * import type { SkyChoice } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * const choice: SkyChoice = { weather: "clear", time: "night", lamps: true };
 * ```
 */
export interface SkyChoice {
  weather?: Weather;
  time?: Time;
  hour?: number;
  lamps?: boolean;
  brightness?: number;
  sunAzimuth?: number;
  /** Degrees the photographed day sky behind is turned, so that two views need not share their clouds. */
  spin?: number;
  cloudBase?: number;
  cloudTop?: number;
  seed?: number;
  /** A photographed sky to use in place of the drawn one, from `loadPhotoSky`; `photoFor` names the one that fits. */
  photo?: PhotoSky | undefined;
}

/**
 * A sky in a three.js scene: add `dome`, `sun` and `sun.target`, give the scene `environment`, and call `air` after each picture.
 *
 * @example
 * ```ts no-run
 * import { createSky, type Sky } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * declare const renderer: import("three").WebGLRenderer;
 * declare const scene: import("three").Scene;
 *
 * const sky: Sky = createSky(renderer, { time: "golden" });
 * scene.add(sky.dome, sky.sun, sky.sun.target);
 * scene.environment = sky.environment;
 * ```
 */
export interface Sky {
  readonly dome: Object3D;
  readonly sun: DirectionalLight;
  readonly environment: Texture;
  set(choice: SkyChoice): void;
  aim(centre: Vector3, radius: number): void;
  air(renderer: WebGLRenderer, camera: PerspectiveCamera, depth: Texture): void;
  drift(seconds: number): void;
  dispose(): void;
}

// Four independent fields of lattice values. The shape and lighting are evaluated at pixel resolution.
function lattice(): DataTexture {
  const bytes = new Uint8Array(256 * 256 * 4);
  let state = 719;
  for (let i = 0; i < bytes.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    bytes[i] = state >>> 24;
  }
  const map = new DataTexture(bytes, 256, 256);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

const VERTEX = `
attribute vec2 corner;
varying vec2 screen;
varying vec3 ray;
void main() {
  screen = corner * 0.5 + 0.5;
  vec4 p = inverse(projectionMatrix) * vec4(corner, 0.5, 1.0);
  ray = (p.xyz / -p.z) * mat3(viewMatrix);
  gl_Position = vec4(corner, 1.0, 1.0);
  #ifdef USE_REVERSED_DEPTH_BUFFER
    gl_Position.z = 0.0;
  #endif
}`;

const AIR_AND_SKY = `
varying vec3 ray;
uniform sampler2D field;
uniform vec2 offset;
uniform vec2 layer;
uniform vec3 sun;
uniform vec3 light;
uniform float night;
uniform float lamps;
uniform float daylight;
uniform float twilight;
uniform float warmth;
uniform float disc;
uniform float deck;
uniform bool low;
uniform float photographed;
uniform vec3 photoHorizon;

vec4 noiseAt(vec2 p, float width) {
  vec2 f = fract(p);
  vec2 uv = (floor(p) + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0;
  vec4 n = textureLod(field, uv, 0.0);
  return mix(n, vec4(0.5), smoothstep(0.45, 1.6, width));
}

vec3 horizon(vec3 dir) {
  if (photographed > 0.5) return photoHorizon;
  float side = smoothstep(0.04, 0.98, dot(dir.xz, sun.xz));
  vec3 noon = mix(vec3(0.28, 0.37, 0.52), vec3(0.54, 0.56, 0.61), side);
  vec3 sunset = mix(vec3(0.29, 0.32, 0.43), vec3(1.52, 0.54, 0.24), side);
  vec3 town = vec3(0.063, 0.103, 0.18) + lamps * vec3(0.085, 0.049, 0.022);
  vec3 sky = mix(town, mix(sunset, noon, daylight), twilight);
  return mix(sky, mix(town, vec3(0.58, 0.62, 0.68), 1.0 - night), deck);
}

vec3 cloudLight(float lit, float rim, float lowGlow) {
  vec3 shade = mix(vec3(0.084, 0.122, 0.21), vec3(0.30, 0.38, 0.53), daylight);
  vec3 edge = mix(vec3(0.22, 0.25, 0.36), vec3(0.61, 0.70, 0.90), daylight);
  vec3 colour = mix(shade, edge, lit) + rim * mix(vec3(0.94, 0.18, 0.035), light * 0.085, daylight);
  vec3 dark = mix(vec3(0.043, 0.073, 0.132), vec3(0.076, 0.115, 0.19), lit);
  dark += vec3(0.045, 0.019, 0.006) * lowGlow * lamps;
  return mix(dark, colour, twilight);
}

// Integrate only the part of the ray inside the slab. The cap also bounds a horizontal ray within it.
vec4 mist(vec3 origin, vec3 dir, float reach, float pixel) {
  float slope = abs(dir.y) < 0.00001 ? (dir.y < 0.0 ? -0.00001 : 0.00001) : dir.y;
  vec2 ends = (layer - origin.y) / slope;
  float start = max(0.0, min(ends.x, ends.y));
  float stop = min(min(reach, 24000.0), max(ends.x, ends.y));
  if (stop <= start) return vec4(0.0);
  float bias = smoothstep(300.0, 2400.0, stop - start);
  float glow = 1.0 - smoothstep(0.0, 0.15, abs(dir.y));
  float previous = start;
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    float fraction = (float(i) + 1.0) / 8.0;
    float nextEnd = mix(start, stop, mix(fraction, fraction * fraction, bias));
    float stride = nextEnd - previous;
    float t = previous + 0.5 * stride;
    previous = nextEnd;
    vec3 pos = origin + dir * t;
    float h = clamp((pos.y - layer.x) / (layer.y - layer.x), 0.0, 1.0);
    vec2 p = pos.xz / 265.0 + offset;
    float w = (t * pixel + stride * 0.32) / 265.0;
    vec4 a = noiseAt(p + h * vec2(0.28, -0.15), w);
    vec4 b = noiseAt(p * 3.73 + a.gb + h, w * 3.73);
    float n = a.r * 0.58 + b.g * 0.28 + noiseAt(p * 13.1 + b.rb + h * 2.0, w * 13.1).b * 0.14;
    float density = smoothstep(0.25, 0.58, n - 0.24 * pow(abs(h * 2.0 - 1.0), 3.0));
    float opacity = 1.0 - exp(-0.048 * stride * density);
    float lit = clamp(0.26 + 0.79 * h - 0.34 * n, 0.0, 1.0);
    vec3 col = cloudLight(lit, 0.0, (1.0 - h) * glow);
    sum += (1.0 - sum.a) * opacity * vec4(col, 1.0);
  }
  sum.rgb = mix(sum.rgb, horizon(dir) * sum.a, 1.0 - exp(-start * 0.00014));
  return sum;
}
`;

const SKY = `
uniform bool broken;
uniform bool reflection;
uniform sampler2D backPicture;
uniform sampler2D lightPicture;
uniform float turned, spun, held, lightScale, exposure;
uniform vec2 fade;
uniform vec3 tint, glow;
uniform float lift;

vec2 around(vec3 d) {
  return vec2(atan(d.z, d.x) / 6.2831853 + 0.5 + turned, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5);
}

// The level of the picture is chosen by hand: the angle round the sky jumps where the picture's two edges meet.
vec3 photoBack(vec3 d, float pixel) {
  vec2 at = around(d) + vec2(spun, 0.0);
  float level = max(0.0, log2(pixel * float(textureSize(backPicture, 0).x) / 6.2831853));
  float up = asin(clamp(d.y, -1.0, 1.0));
  // the slide dies away toward the top, or the sky overhead would be drawn out into streaks
  float slid = at.y + lift * (1.0 - clamp(up / 1.5707963, 0.0, 1.0));
  vec3 colour = textureLod(backPicture, vec2(at.x, (slid - 1.0 + held) / held), level).rgb * tint;
  return mix(photoHorizon, colour, smoothstep(fade.x, fade.y, up)) + glow * exp(-max(up, 0.0) * 11.0);
}

vec3 vault(vec3 d, float pixel) {
  float y = max(d.y, 0.0);
  float facing = max(dot(d, sun), 0.0);
  float angle = length(d - sun);
  vec3 blue = mix(vec3(0.135, 0.225, 0.49), vec3(0.030, 0.108, 0.33), sqrt(y));
  blue *= 1.0 + 0.26 * facing * facing;
  vec3 evening = mix(vec3(0.086, 0.156, 0.31), vec3(0.014, 0.046, 0.14), sqrt(y));
  vec3 midnight = mix(vec3(0.055, 0.105, 0.19), vec3(0.018, 0.042, 0.098), sqrt(y));
  vec3 zenith = mix(midnight, mix(evening, blue, daylight), twilight);
  vec3 sky = mix(zenith, horizon(d), exp(-y * mix(10.0, 24.0, daylight)));
  float sunward = smoothstep(0.04, 0.98, dot(d.xz, sun.xz));
  sky += warmth * sunward * vec3(0.54, 0.14, 0.04) * exp(-abs(y - 0.055) * 22.0);
  float radius = 0.0047;
  float edge = max(0.0002, pixel * 0.52);
  float disk = (1.0 - smoothstep(radius - edge, radius + edge, angle)) * min(1.0, radius * radius / (edge * edge));
  float halo = 0.24 * exp(-angle * 5.8) + 2.4 * exp(-angle * 28.0);
  sky += light * (halo + disk * (reflection ? 8.0 : 32.0)) * disc * smoothstep(-0.009, 0.0, d.y);

  if (broken || deck > 0.0) {
    // Compress the distant banks vertically, but keep the small billows round.
    vec2 q = d.xz * (5.6 + 36.0 * exp(-3.6 * y));
    vec2 detail = 68.0 * d.xz / (1.0 + y);
    if (deck > 0.0) {
      q = 4.2 * d.xz / (0.52 + 0.85 * y);
      detail = q * 2.06;
    }
    float width = length(fwidth(q));
    float scale = length(fwidth(detail));
    float footprint = max(width, 0.5 * scale);
    vec4 wind = noiseAt(q * 1.37 + offset, width * 1.37);
    vec2 base = q + offset + (wind.gb - 0.5) * 0.54;
    vec2 p = detail + offset * 2.4 + (wind.ar - 0.5) * 0.92;
    vec2 tangent = sun.xz - d.xz * ((dot(d, sun) + sun.y) / (1.0 + y));
    vec2 toward = tangent * 0.24 - d.xz * 0.14;
    float mass = 0.42 * noiseAt(base, width).r;
    float shadow = 0.42 * noiseAt(base + toward, width).r;
    toward *= 1.65;
    const mat2 turn = mat2(1.68, 1.19, -1.19, 1.68);
    float weight = 0.275;
    for (int i = 0; i < 5; i++) {
      float a = noiseAt(p, scale).r;
      mass += weight * a;
      if (i < 3) shadow += weight * noiseAt(p + toward, scale).r;
      else shadow += weight * a;
      p = turn * p + vec2(23.4, 7.9);
      toward = turn * toward * 0.84;
      weight *= 0.55;
      scale *= 2.06;
    }
    float threshold = 0.50 + 0.045 * (1.0 - twilight);
    float feather = 0.022 + 0.14 * min(footprint, 0.85);
    float cover = smoothstep(threshold - feather, threshold + feather, mass);
    cover = mix(cover, 0.50 - 0.15 * (1.0 - twilight), smoothstep(0.55, 1.6, footprint));
    float lit = smoothstep(-0.16, 0.16, mass - shadow + 0.066 - 0.55 * (mass - 0.5) - 0.05 * y);
    float rim = (1.0 - smoothstep(0.43, 0.54, shadow)) * (1.0 - smoothstep(0.51, 0.64, mass));
    rim *= mix(sunward * exp(-y * 5.0), 0.25 + 0.75 * facing, daylight);
    vec3 cloud = cloudLight(lit, rim, (1.0 - lit) * exp(-y * 14.0));
    sky = mix(sky, cloud, cover * smoothstep(0.0, 0.042, y));
    if (deck > 0.0) {
      float grey = (0.56 + 0.69 * sqrt(y)) * (1.15 - 0.30 * mass);
      vec3 roof = mix(cloudLight(0.12, 0.0, 0.12), vec3(0.94, 0.98, 1.04), daylight) * grey;
      sky = mix(horizon(d), roof, 1.0 - exp(-y * 8.0));
    }
  }
  return sky;
}
`;

const CITY = `
float lot(vec2 p) {
  vec3 v = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  v += dot(v, v.yzx + 33.33);
  return fract((v.x + v.y) * v.z);
}

float stripe(float p, float width, float halfSize) {
  float edge = abs(fract(p) - 0.5);
  float w = max(0.001, width * 0.5);
  float line = 1.0 - smoothstep(halfSize - w, halfSize + w, edge);
  return mix(line, 2.0 * halfSize, smoothstep(0.35, 1.0, width));
}

vec3 city(vec3 d, float pixel, vec3 sky) {
  vec3 amber = lamps * vec3(1.22, 0.68, 0.24);
  vec3 ambient = horizon(d) * 0.19;
  vec2 plan = d.xz * 3.2 / max(-d.y, 0.13);
  float span = 3.2 * pixel / max(0.017, d.y * d.y);
  float road = max(stripe(plan.x, span, 0.072), stripe(plan.y, span, 0.058));
  float block = mix(lot(floor(plan + 0.5)), 0.5, smoothstep(0.35, 1.0, span));
  vec3 ground = ambient * (0.45 + 0.75 * block) * (1.0 - 0.57 * road);
  ground += amber * road * stripe((plan.x + plan.y) * 4.0, span * 4.0, 0.11) * 0.48;
  vec3 result = mix(ground, sky, smoothstep(-0.10, 0.0, d.y));
  float bearing = atan(d.x, d.z) / 6.2831853 + 0.5;
  for (int i = 0; i < 2; i++) {
    float row = float(i);
    float count = mix(94.0, 39.0, row);
    float across = bearing * count;
    vec2 id = vec2(mod(floor(across), count), row + 7.0);
    float height = 0.009 + pow(lot(id), 3.0) * mix(0.085, 0.21, row);
    float base = mix(-0.12, -0.39, row);
    float wall = stripe(across, pixel * count / 6.2831853, 0.46 - row * 0.085);
    wall *= (1.0 - smoothstep(height - pixel, height + pixel, d.y)) * smoothstep(base, base + 0.08, d.y);
    vec2 grid = vec2(across * 6.0, d.y * 52.0);
    vec2 stepSize = pixel * vec2(count * 6.0 / 6.2831853, 52.0);
    float pane = stripe(grid.x, stepSize.x, 0.29) * stripe(grid.y, stepSize.y, 0.24);
    float occupied = step(0.74, lot(floor(grid) + row));
    occupied = mix(occupied, 0.26, smoothstep(0.35, 1.0, max(stepSize.x, stepSize.y)));
    vec3 face = ambient * (0.53 + 1.12 * lot(id + 16.0) + 0.33 * pane);
    face += amber * occupied * pane;
    result = mix(result, mix(face, horizon(d), 0.26 - 0.21 * row), wall);
  }
  return mix(ground, result, smoothstep(-0.45, -0.30, d.y));
}

void main() {
  vec3 d = normalize(ray);
  float pixel = max(length(dFdx(d)), length(dFdy(d)));
  bool photo = photographed > 0.5;
  vec3 colour;
  if (!photo) colour = vault(d, pixel);
  else if (reflection) colour = min(textureLod(lightPicture, around(d), 0.0).rgb * tint * lightScale, vec3(12.0));
  else colour = photoBack(d, pixel) * exposure;
  if (reflection) {
    if (low) {
      vec4 bank = mist(cameraPosition, d, 24000.0, pixel);
      colour = colour * (1.0 - bank.a) + bank.rgb;
    }
    if (!photo) colour *= mix(vec3(1.0), vec3(0.67, 0.76, 0.90), daylight * (1.0 - deck));
    if (d.y < 0.24) colour = city(d, pixel, colour);
  }
  gl_FragColor = vec4(colour, 1.0);
  // A photograph is already developed.
  if (!photo) {
    #include <tonemapping_fragment>
  }
  #include <colorspace_fragment>
}`;

const AIR = `
varying vec2 screen;
uniform sampler2D depth;
uniform vec2 clipRange;
uniform float extinction;

void main() {
  vec3 d = normalize(ray);
  float pixel = max(length(dFdx(d)), length(dFdy(d)));
  float z = texture2D(depth, screen).r;
  #ifdef USE_REVERSED_DEPTH_BUFFER
    z = 1.0 - z;
  #endif
  float nearZ = clipRange.x;
  float farZ = clipRange.y;
  #ifdef USE_LOGDEPTHBUF
    float axial = exp2(z * log2(1.0 + farZ)) - 1.0;
  #else
    float axial = nearZ * farZ / mix(farZ, nearZ, z);
  #endif
  bool background = z >= 1.0;
  float reach = background ? 24000.0 : axial * length(ray);
  float haze = 0.0;
  if (!background && reach > 200.0) {
    // Mean density along a sloping line through an exponential atmosphere.
    float start = max(0.0, cameraPosition.y + d.y * 200.0);
    float end = max(0.0, cameraPosition.y + d.y * reach);
    float change = abs(end - start) / 420.0;
    float mean = exp(-min(start, end) / 420.0);
    if (change > 0.001) mean *= (1.0 - exp(-change)) / change;
    haze = 1.0 - exp(-extinction * (reach - 200.0) * mean);
  }
  vec4 bank = vec4(0.0);
  if (low) bank = mist(cameraPosition, d, reach, pixel);
  float behind = haze * (1.0 - bank.a);
  float alpha = bank.a + behind;
  if (alpha <= 0.0) discard;
  gl_FragColor = vec4((bank.rgb + behind * horizon(d)) / alpha, alpha);
  if (photographed < 0.5) {
    #include <tonemapping_fragment>
  }
  #include <colorspace_fragment>
}`;

function smooth(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * A sky with its sun, reflections, haze and clouds.
 *
 * @param renderer - The renderer that will draw it.
 * @param choice - The weather and hour to start with.
 * @returns The sky.
 * @example
 * ```ts no-run
 * import { createSky } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * declare const renderer: import("three").WebGLRenderer;
 * declare const centre: import("three").Vector3;
 *
 * const sky = createSky(renderer, { weather: "clouds", time: "dusk" });
 * sky.aim(centre, 300);
 * ```
 */
export function createSky(renderer: WebGLRenderer, choice: SkyChoice = {}): Sky {
  const sun = new DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0003;
  sun.shadow.radius = 3;
  const centre = new Vector3();
  let radius = 1;

  function aim(at: Vector3, size: number): void {
    centre.copy(at);
    radius = Math.max(0.01, size);
    sun.position.copy(centre).addScaledVector(HOUR.sun.value, radius * 3);
    sun.target.position.copy(centre);
    const camera = sun.shadow.camera;
    camera.left = camera.bottom = -radius * 1.12;
    camera.right = camera.top = radius * 1.12;
    camera.near = radius;
    camera.far = radius * 5;
    camera.updateProjectionMatrix();
    sun.shadow.normalBias = radius * 0.001;
    sun.shadow.needsUpdate = true;
  }

  const uniforms = {
    ...HOUR,
    field: { value: lattice() },
    offset: { value: new Vector2() },
    layer: { value: new Vector2() },
    daylight: { value: 1 },
    twilight: { value: 1 },
    warmth: { value: 0 },
    disc: { value: 1 },
    deck: { value: 0 },
    low: { value: false },
    broken: { value: true },
    extinction: { value: 0 },
    photographed: { value: 0 },
    photoHorizon: { value: new Vector3() },
    backPicture: { value: null as Texture | null },
    lightPicture: { value: null as Texture | null },
    turned: { value: 0 },
    spun: { value: 0 },
    held: { value: 1 },
    lightScale: { value: 1 },
    exposure: { value: 1 },
    fade: { value: new Vector2() },
    tint: { value: new Vector3(1, 1, 1) },
    glow: { value: new Vector3() },
    lift: { value: 0 },
  };
  // The triangle has no area in a caller's override depth or picking pass.
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(new Float32Array(9), 3));
  geometry.setAttribute("corner", new Float32BufferAttribute([-1, -1, 3, -1, -1, 3], 2));
  function screen(material: ShaderMaterial): Mesh<BufferGeometry, ShaderMaterial> {
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.layers.enableAll();
    return mesh;
  }
  function skyMaterial(reflection: boolean): ShaderMaterial {
    return new ShaderMaterial({
      uniforms: { ...uniforms, reflection: { value: reflection } },
      vertexShader: VERTEX,
      fragmentShader: AIR_AND_SKY + SKY + CITY,
      depthWrite: false,
      toneMapped: !reflection,
    });
  }
  const dome = screen(skyMaterial(false));
  dome.renderOrder = 1e9;
  const source = new Scene();
  const reflected = screen(skyMaterial(true));
  source.add(reflected);
  const cube = new WebGLCubeRenderTarget(256, { type: HalfFloatType, depthBuffer: false, generateMipmaps: false });
  const capture = new CubeCamera(0.1, 10, cube);
  const generator = new PMREMGenerator(renderer);
  let filtered: WebGLRenderTarget | undefined;
  let baked = "";

  const overlay = new Scene();
  const depthMap = { value: null as Texture | null };
  const clipRange = new Vector2();
  const airMesh = screen(new ShaderMaterial({
    uniforms: { ...uniforms, depth: depthMap, clipRange: { value: clipRange } },
    vertexShader: VERTEX,
    fragmentShader: AIR_AND_SKY + AIR,
    depthWrite: false,
    depthTest: false,
    transparent: true,
  }));
  overlay.add(airMesh);

  function air(output: WebGLRenderer, camera: PerspectiveCamera, depth: Texture): void {
    depthMap.value = depth;
    clipRange.set(camera.near, camera.far);
    const clear = output.autoClear;
    output.autoClear = false;
    try {
      output.render(overlay, camera);
    } finally {
      output.autoClear = clear;
      depthMap.value = null;
    }
  }

  let settings: SkyChoice = {};
  let elapsed = 0;
  function drift(seconds: number): void {
    elapsed += seconds;
    const seed = settings.seed ?? 7;
    uniforms.offset.value.set((seed * 17.37) % 251 - elapsed * 0.012, (seed * 41.79) % 253 + elapsed * 0.004);
  }

  // A photograph fixes where the sun stands and what colour everything is; it is turned until its sun is at the bearing asked for.
  function stand(photo: PhotoSky, bearing: number, lamps: boolean | undefined, low: boolean): void {
    const kind = PHOTO_SKIES[photo.name];
    const elevation = kind.sunElevation * Math.PI / 180;
    HOUR.sun.value.set(Math.sin(bearing) * Math.cos(elevation), Math.sin(elevation), Math.cos(bearing) * Math.cos(elevation));
    HOUR.night.value = kind.night;
    HOUR.lamps.value = Number(lamps ?? kind.lamps);
    HOUR.light.value.setRGB(...kind.sunColour);
    sun.color.copy(HOUR.light.value);
    sun.intensity = kind.sun * (low ? 0.4 : 1);
    aim(centre, radius);
    uniforms.daylight.value = 1 - kind.night;
    uniforms.photoHorizon.value.set(...kind.horizon);
    uniforms.tint.value.set(...kind.tint);
    uniforms.glow.value.set(...kind.glow);
    uniforms.lift.value = kind.lift / 180;
    uniforms.lightScale.value = kind.light;
    uniforms.held.value = photo.held;
    uniforms.turned.value = kind.sunAt - 0.5 - (Math.PI / 2 - bearing) / (2 * Math.PI);
    const floor = kind.floor * Math.PI / 180;
    uniforms.fade.value.set(...(floor > 0 ? [floor - 0.04, floor + 0.2] as const : [-0.03, 0.015] as const));
  }

  function set(next: SkyChoice): void {
    settings = { ...settings, ...next };
    if (next.time !== undefined && next.hour === undefined) delete settings.hour;
    const { weather = "clouds", time = "day", hour = HOURS[time], lamps, brightness = 1, sunAzimuth, spin = 0, cloudBase = 420, cloudTop = 520, photo } = settings;
    const turn = (Math.max(0, Math.min(24, hour)) - 12) * Math.PI / 12;
    const bearing = sunAzimuth === undefined ? turn : sunAzimuth * Math.PI / 180;
    const elevation = 0.80 * Math.cos(turn);
    const moon = 1 - smooth(-0.24, -0.06, elevation);
    const high = elevation * (1 - 2 * moon);
    const flat = Math.sqrt(1 - high * high);
    const day = smooth(-0.065, 0.34, elevation);
    const night = 1 - smooth(-0.17, 0.10, elevation);
    const direct = smooth(-0.035, 0.22, elevation);
    const overcast = weather === "overcast";
    const low = weather === "low";

    HOUR.sun.value.set(Math.sin(bearing) * flat, high, Math.cos(bearing) * flat);
    HOUR.night.value = night;
    HOUR.lamps.value = lamps === undefined ? 1 - smooth(-0.06, 0.045, elevation) : Number(lamps);
    HOUR.light.value.setRGB(1 - 0.58 * moon, 0.39 + 0.54 * day + 0.21 * moon, 0.145 + 0.67 * day + 0.855 * moon);
    sun.color.copy(HOUR.light.value);
    const sunlight = 3.45 - 0.85 * day;
    sun.intensity = (sunlight * direct + 0.16 * moon * moon) * (overcast ? 0.035 : low ? 0.24 : weather === "clouds" ? 0.84 : 1);
    aim(centre, radius);
    uniforms.daylight.value = day;
    uniforms.twilight.value = smooth(-0.206, -0.014, elevation);
    uniforms.warmth.value = (1 - day) * uniforms.twilight.value;
    uniforms.disc.value = smooth(-0.06, 0.03, elevation) + 0.098 * moon;
    uniforms.deck.value = Number(overcast);
    uniforms.low.value = low;
    uniforms.broken.value = weather === "clouds";
    uniforms.layer.value.set(cloudBase, Math.max(cloudTop, cloudBase + 1));
    uniforms.extinction.value = (low ? 0.00019 : overcast ? 0.00014 : weather === "clouds" ? 0.000095 : 0.000055) * (1 - 0.4 * night);
    drift(0);
    renderer.toneMappingExposure = Math.max(0.5, Math.min(2, brightness));
    uniforms.exposure.value = renderer.toneMappingExposure;
    uniforms.photographed.value = Number(photo !== undefined);
    uniforms.backPicture.value = photo?.back ?? null;
    uniforms.lightPicture.value = photo?.light ?? null;
    if (photo) stand(photo, bearing, lamps, low);
    // only by day: at the other hours the glow in the picture has to stay with the sun
    uniforms.spun.value = photo && PHOTO_SKIES[photo.name].night === 0 ? spin / 360 : 0;

    // Exposure is applied after lighting. Keep the texture already assigned to the scene.
    const key = [weather, turn, bearing, photo?.name, HOUR.lamps.value, cloudBase, cloudTop, settings.seed ?? 7, elapsed].join("/");
    if (filtered && key === baked) return;
    capture.update(renderer, source);
    filtered = generator.fromCubemap(cube.texture, filtered as Parameters<PMREMGenerator["fromCubemap"]>[1]);
    baked = key;
  }

  set(choice);
  return {
    dome,
    sun,
    environment: filtered!.texture,
    set,
    aim,
    air,
    drift,
    dispose() {
      geometry.dispose();
      dome.material.dispose();
      reflected.material.dispose();
      airMesh.material.dispose();
      uniforms.field.value.dispose();
      filtered?.dispose();
      generator.dispose();
      cube.dispose();
      sun.dispose();
    },
  };
}
