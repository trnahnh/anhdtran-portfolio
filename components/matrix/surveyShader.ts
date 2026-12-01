/**
 * The survey map: the field behind every page, /profile included unless its
 * fluid room is switched on (lib/fluidRoom).
 *
 * Contour lines of a terrain that is almost never fully seen. Most of the
 * map is a faint ghost. Broad patches of it surface to full strength and sink
 * back again, drifting slowly across the screen like light moving through
 * cloud, so the land shows itself a piece at a time and never all at once.
 * There is no direction to it and nothing to follow. Every fifth contour is
 * an index line, heavier, the way a printed survey map is drawn.
 *
 * On arrival the map emerges the same way: the patches that are up come
 * through first and the rest fills in over ARRIVE seconds. On the home page
 * that starts as the portrait scan fades.
 *
 * The section readouts are not drawn as charts. Their buffer, blurred on the
 * CPU, is added to the terrain inside the right-margin window, so a readout
 * rises out of the land as a landform, held legible even under cloud. Its
 * summit contours are the only red on the map, brightening when a patch
 * surfaces over them: red is a reading, never decoration.
 *
 * Two passes, one context, a fullscreen triangle each:
 *
 *   HEIGHT   the terrain, the readout and the surfacing field, evaluated at
 *            1/DOWNSAMPLE of the resolution into an RGBA8 target (height
 *            packed into 16 bits in RG, readout in B, surfacing in A).
 *            This is where the noise is, and the land is smooth at the scale
 *            it is drawn, so it costs a ninth of what it would per pixel.
 *   CONTOUR  per screen pixel: four texel reads, a bilinear height, and the
 *            distance to the nearest contour in pixels. Lines stay crisp at
 *            any device pixel ratio because they are drawn here, not there.
 *
 * Heights are in contour intervals. The terrain is computed from CSS-pixel
 * coordinates, so it is the same land at any device pixel ratio, and each
 * route sits on its own region of it (uOffset).
 */

export const SURVEY_ARRIVE = 3; // seconds for the map to emerge on arrival
export const SURVEY_DOWNSAMPLE = 3; // height pass resolution divisor

// Packed height range, in contour intervals: [H_MIN, H_MIN + H_SPAN].
const H_MIN = "-16.0";
const H_SPAN = "40.0";

export const SURVEY_VERT = `
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const PRECISION = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;

export const SURVEY_HEIGHT_FRAG = `${PRECISION}
uniform vec2      uRes;     // full drawing buffer, device pixels
uniform vec2      uLow;     // this target, texels
uniform float     uDpr;     // device pixels per CSS pixel
uniform float     uTime;    // seconds, drives the slow drift
uniform vec2      uOffset;  // this route's region of the map, terrain units
uniform vec4      uBox;     // readout window, device pixels: x, y, w, h
uniform sampler2D uData;

// CSS pixels per terrain unit. Larger is broader land.
const float SCALE  = 360.0;
// Contour intervals across the terrain's full relief.
const float RELIEF = 10.0;
// Contour intervals a full-strength readout raises the land by.
const float LIFT   = 8.0;

// 2D simplex noise. Ian McEwan, Ashima Arts (MIT).
vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439,
                     -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x  = a0.x  * x0.x   + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

// Land. A slow domain warp keeps it from looking like noise: ridges bend,
// valleys wander, and it drifts by a few pixels a second.
float terrain(vec2 css) {
  vec2 p = css / SCALE + uOffset;
  float t = uTime * 0.01;
  vec2 w = vec2(snoise(p * 0.6 + vec2(t, -t)),
                snoise(p * 0.6 + vec2(5.2 - t, 1.3 + t)));
  p += w * 0.5;
  float h = 0.62 * snoise(p)
          + 0.26 * snoise(p * 2.07 + vec2(3.1, 1.7))
          + 0.12 * snoise(p * 4.13 - vec2(7.7, 2.9));
  return h * RELIEF;
}

// The readout, as land. Feathered at the window's edge so it rises out of
// the terrain rather than sitting on it like a stamp.
float readout(vec2 frag) {
  vec2 bc = (frag - uBox.xy) / max(uBox.zw, vec2(1.0));
  float win = smoothstep(0.0, 0.14, bc.x) * smoothstep(1.0, 0.86, bc.x)
            * smoothstep(0.0, 0.16, bc.y) * smoothstep(1.0, 0.84, bc.y)
            * step(1.0, uBox.z);
  return texture2D(uData, clamp(bc, 0.0, 1.0)).r * win;
}

// Where the land shows: 0 under cloud, 1 fully surfaced. Two octaves drifting
// on different headings, so a patch changes shape as it travels and the
// pattern never visibly repeats. About 15 CSS pixels a second.
float surfacing(vec2 css) {
  vec2 p = css / 820.0 + uOffset * 0.4;
  float t = uTime;
  float s = 0.65 * snoise(p + vec2(t * 0.018, -t * 0.011))
          + 0.35 * snoise(p * 1.9 + vec2(9.1 - t * 0.027, 4.7 + t * 0.02));
  return smoothstep(-0.05, 0.6, s);
}

void main() {
  // This texel's centre, in full-resolution device pixels.
  vec2 frag = gl_FragCoord.xy * (uRes / uLow);
  vec2 css = frag / uDpr;
  float d = readout(frag);
  float h = terrain(css) + d * LIFT;
  float v = clamp((h - (${H_MIN})) / ${H_SPAN}, 0.0, 0.99998);
  float hi = floor(v * 255.0) / 255.0;
  float lo = fract(v * 255.0);
  gl_FragColor = vec4(hi, lo, d, surfacing(css));
}
`;

const CONTOUR_BODY = `
uniform vec2      uRes;     // drawing buffer, device pixels
uniform vec2      uLow;     // height target, texels
uniform float     uDpr;
uniform float     uAge;     // seconds since the map began to emerge
uniform vec3      uInk;
uniform vec3      uAccent;
uniform float     uAmp;     // global intensity; the portrait scan fades it
uniform float     uRest;    // how much of the map shows under cloud
uniform float     uStill;   // 1 under reduced motion: a held map
uniform float     uStrength;// peak line opacity, per theme
uniform vec3      uColumn;  // reading frame, device px: left, right, falloff
uniform float     uFog;     // how much of the map the frame's haze hides
uniform sampler2D uHeight;

const float ARRIVE = ${SURVEY_ARRIVE.toFixed(1)};

vec3 texel(vec2 i) {
  vec4 s = texture2D(uHeight, (clamp(i, vec2(0.0), uLow - 1.0) + 0.5) / uLow);
  return vec3((s.r + s.g / 255.0) * ${H_SPAN} + (${H_MIN}), s.b, s.a);
}

// Height (x), readout (y) and surfacing (z) at a full-resolution pixel,
// bilinear by hand: the packed height cannot be filtered by the hardware.
vec3 heightAt(vec2 frag) {
  vec2 p = frag * (uLow / uRes) - 0.5;
  vec2 i = floor(p);
  vec2 f = p - i;
  vec3 a = texel(i);
  vec3 b = texel(i + vec2(1.0, 0.0));
  vec3 c = texel(i + vec2(0.0, 1.0));
  vec3 e = texel(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, e, f.x), f.y);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec3 s = heightAt(frag);
  float f = s.x;
  float d = s.y;
  float surf = s.z;

#ifdef HAS_DERIVATIVES
  float fw = fwidth(f);
#else
  float fw = abs(heightAt(frag + vec2(1.0, 0.0)).x - f)
           + abs(heightAt(frag + vec2(0.0, 1.0)).x - f);
#endif

  // Distance to the nearest contour, in device pixels.
  float idx   = floor(f + 0.5);
  float major = 1.0 - step(0.5, mod(idx, 5.0));
  float dist  = abs(f - idx) / max(fw, 1e-4);
  float w     = mix(0.8, 1.5, major) * uDpr;
  float line  = 1.0 - smoothstep(w * 0.5 - 0.5, w * 0.5 + 0.6, dist);
  // Where contours crowd closer than a few pixels they would fuse into a
  // smear; a surveyor drops them there, and so does this.
  line *= 1.0 - smoothstep(0.3, 0.65, fw);
  float weight = mix(0.5, 1.0, major);

  // Arrival: surfaced patches come through first, the rest fills in.
  float arrive = clamp((uAge - (1.0 - surf) * ARRIVE * 0.5) / (ARRIVE * 0.5), 0.0, 1.0);
  arrive = mix(arrive * arrive * (3.0 - 2.0 * arrive), 1.0, uStill);

  // A held map under reduced motion: the drift is stopped, so give it the
  // strength a surfaced patch would have had some of the time.
  float reveal = mix(uRest + (1.0 - uRest) * surf, min(1.0, uRest * 2.5), uStill);
  // The readout's landform stays legible under cloud.
  reveal = max(reveal, smoothstep(0.08, 0.35, d) * 0.55) * arrive;

  // Summit contours of a readout: always red, brighter when surfaced.
  float summit = smoothstep(0.5, 0.7, d);
  float lit    = mix(0.55 + 0.45 * surf, 0.8, uStill) * arrive;
  vec3  col    = mix(uInk, uAccent, summit);
  float a      = line * mix(weight, 1.0, summit) * mix(reveal, lit, summit);

  // The haze over the reading frame. A function of x alone, so it has no
  // edges to find: full strength across the frame, easing out over the
  // margin, starting well inside the frame so there is no line where it
  // begins. Drawn here rather than as a CSS ground with a blurred shadow,
  // which always left a step at the column's border. The readout's landform
  // is held clear of it.
  float beyond = max(uColumn.x - frag.x, frag.x - uColumn.y);
  float under  = 1.0 - smoothstep(-0.5 * uColumn.z, uColumn.z, beyond);
  under *= 1.0 - smoothstep(0.08, 0.35, d);
  a *= 1.0 - uFog * under;

  gl_FragColor = vec4(col, a * uStrength * uAmp);
}
`;

/** The contour pass, with screen-space derivatives when the context has them. */
export function surveyContourFrag(derivatives: boolean): string {
  const head = derivatives
    ? "#extension GL_OES_standard_derivatives : enable\n#define HAS_DERIVATIVES\n"
    : "";
  return `${head}${PRECISION}${CONTOUR_BODY}`;
}
