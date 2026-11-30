/**
 * The cell grid: the field that ran behind every page until 2026-11-30.
 *
 * A grid of square cells with a gutter between them, lit by a refresh bar
 * crossing the field and by the section readouts in the right-margin window.
 * Replaced by the survey map in ./surveyShader.ts, because a screen of
 * blinking blocks read as a loading screen under the site's type. Kept here,
 * unmounted, under the nothing-deleted rule. It expects the uniforms the old
 * InstrumentMatrix set: uRes, uCell (cell size in buffer pixels), uTime,
 * uInk, uAccent, uAmp, uBox (readout window in cells) and uData.
 */
export const CELL_GRID_FRAG = `
precision mediump float;

uniform vec2      uRes;
uniform float     uCell;
uniform float     uTime;
uniform vec3      uInk;
uniform vec3      uAccent;
uniform float     uAmp;
uniform vec4      uBox;   // readout window in cells: x, y, w, h (0 w = none)
uniform sampler2D uData;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec2 cell  = floor(gl_FragCoord.xy / uCell);
  vec2 local = fract(gl_FragCoord.xy / uCell);

  // A gutter on every side, so the field reads as discrete plates rather
  // than a wash. Multiplied into alpha instead of discarded: discard is
  // expensive on the tile-based GPUs this has to hold 60fps on.
  float inset =
      step(0.10, local.x) * step(local.x, 0.90) *
      step(0.10, local.y) * step(local.y, 0.90);

  vec2 grid = max(floor(uRes / uCell), vec2(1.0));

  // Idle: a refresh bar crossing the field, leaving a decaying trail. An
  // instrument with nothing to report still sweeps.
  float sweep = fract(uTime * 0.05 - cell.x / grid.x);
  float band  = smoothstep(0.00, 0.04, sweep) * smoothstep(0.34, 0.06, sweep);
  float idle  = band * step(0.62, hash(cell));

  // Authored content, written by the score, confined to a window in the
  // margin beside the reading column so a chart is a chart and never a
  // pattern under the words. The window keeps the buffer's aspect, so the
  // readout is drawn at a size that fits, not stretched across the screen.
  // No window (a phone, a narrow laptop) means no chart: the idle sweep is
  // the whole field there.
  vec2  bc   = (cell - uBox.xy + 0.5) / max(uBox.zw, vec2(1.0));
  float inBox = step(0.0, bc.x) * step(bc.x, 1.0) * step(0.0, bc.y) * step(bc.y, 1.0)
              * step(0.5, uBox.z);
  float data = texture2D(uData, bc).r * inBox;

  float v   = clamp(idle * 0.55 + data, 0.0, 1.0);
  // Red is a reading, not decoration: only a chart's peaks, never the sweep.
  vec3  ink = mix(uInk, uAccent, smoothstep(0.85, 1.0, data));

  gl_FragColor = vec4(ink, v * uAmp * inset);
}
`;
