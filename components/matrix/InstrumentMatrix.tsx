"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { useFluidShown } from "@/hooks/useFluidRoom";
import { getFluidShown } from "@/lib/fluidRoom";
import { DATA_H, DATA_W, matrix } from "./matrixStore";
import {
  SURVEY_ARRIVE,
  SURVEY_DOWNSAMPLE,
  SURVEY_HEIGHT_FRAG,
  SURVEY_VERT,
  surveyContourFrag,
} from "./surveyShader";

/**
 * The site's one WebGL scene: the survey map. See ./surveyShader.ts for what
 * is drawn; this file owns the context, the clock and the inputs.
 *
 * Two fullscreen-triangle draws a frame and no geometry: the terrain's
 * height at a third of the resolution into an offscreen target, then the
 * contour lines at full resolution from it. Splitting them took the frame
 * from about 4.5ms of GPU time at 1080p on a laptop RTX 4050 to a fraction
 * of that, because the noise is the expensive part and the land is smooth.
 *
 * Content comes from a 128x72 greyscale buffer that the score (MatrixScore)
 * writes the current section's readout into. Here it is blurred before it is
 * uploaded, because a readout is drawn as land and hard-edged pixels would
 * come out as a staircase of contours.
 *
 * Inputs it owns:
 *   - the arrival clock: matrix.arriveAt marks when the map began to emerge.
 *     Set on every start of the scene, and again by PortraitScan as its fade
 *     begins, so the land comes through as the figure goes.
 *   - the region: every route sits on its own part of one large map, and a
 *     route change glides the map there instead of cutting.
 *
 * The cell grid this replaced is kept in ./cellGridShader.ts.
 */

// How much of the map shows under cloud, between surfaced patches.
const REST = 0.2;
// Seconds for a route change's glide to mostly settle.
const GLIDE = 0.35;

/**
 * The region of the map a route sits on, in terrain units (one unit is
 * 360 CSS pixels). Home is the origin. Everything else is hashed to a point a
 * few screens away, so each case study has its own land and a return trip
 * comes back to the same place. Kept within a few units of the origin: the
 * noise is evaluated in floats, and a phone's mediump falls apart far out.
 */
function regionFor(path: string): [number, number] {
  if (path === "/") return [0, 0];
  let h = 2166136261;
  for (let i = 0; i < path.length; i++) {
    h = Math.imul(h ^ path.charCodeAt(i), 16777619);
  }
  h >>>= 0;
  const angle = ((h % 3600) / 3600) * Math.PI * 2;
  const radius = 2.2 + (((h >>> 12) % 1000) / 1000) * 2.4;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
}

/**
 * Two passes of a separable box blur, radius R, which is close enough to a
 * Gaussian for this, from src into dst through one scratch row/column.
 */
const BLUR_R = 5;
// The height every readout's highest point is scaled to, out of 255.
const SUMMIT = 215;
function blur(src: Uint8Array, dst: Uint8Array, tmp: Float32Array) {
  const W = DATA_W;
  const H = DATA_H;
  const span = BLUR_R * 2 + 1;
  dst.set(src);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) {
      const row = y * W;
      let acc = 0;
      for (let k = -BLUR_R; k <= BLUR_R; k++) acc += dst[row + Math.min(W - 1, Math.max(0, k))];
      for (let x = 0; x < W; x++) {
        tmp[x] = acc / span;
        acc += dst[row + Math.min(W - 1, x + BLUR_R + 1)] - dst[row + Math.max(0, x - BLUR_R)];
      }
      for (let x = 0; x < W; x++) dst[row + x] = tmp[x];
    }
    for (let x = 0; x < W; x++) {
      let acc = 0;
      for (let k = -BLUR_R; k <= BLUR_R; k++) acc += dst[Math.min(H - 1, Math.max(0, k)) * W + x];
      for (let y = 0; y < H; y++) {
        tmp[y] = acc / span;
        acc +=
          dst[Math.min(H - 1, y + BLUR_R + 1) * W + x] - dst[Math.max(0, y - BLUR_R) * W + x];
      }
      for (let y = 0; y < H; y++) dst[y * W + x] = tmp[y];
    }
  }

  // Blurring flattens a thin chart (a wave, a curve) far more than a filled
  // one, so readouts would rise to very different heights. Normalise the
  // summit instead, so every section's landform reaches the red contour.
  // Capped, so a near-empty buffer does not become a mountain.
  let max = 0;
  for (let i = 0; i < dst.length; i++) if (dst[i] > max) max = dst[i];
  if (max < 8) return;
  const gain = Math.min(10, SUMMIT / max);
  for (let i = 0; i < dst.length; i++) dst[i] = Math.min(255, dst[i] * gain);
}

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  return shader;
}

function readColor(name: string, fallback: [number, number, number]) {
  if (typeof window === "undefined") return fallback;
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(raw);
  if (!hex) return fallback;
  const n = parseInt(hex[1], 16);
  return [
    ((n >> 16) & 255) / 255,
    ((n >> 8) & 255) / 255,
    (n & 255) / 255,
  ] as [number, number, number];
}

function readNumber(name: string, fallback: number) {
  const n = parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue(name),
  );
  return Number.isFinite(n) ? n : fallback;
}

export default function InstrumentMatrix() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pathname = usePathname();
  const reducedMotion = usePrefersReducedMotion();

  // The region the map is gliding toward. A ref, so a route change moves
  // the map without tearing down the scene.
  const regionRef = useRef<[number, number]>(regionFor(pathname));
  useEffect(() => {
    regionRef.current = regionFor(pathname);
  }, [pathname]);

  // /profile runs the map too, unless the visitor has switched its fluid
  // room on (lib/fluidRoom). The fluid is a WebGL scene of its own, and the
  // two must never share a GPU, so the map stands down while it shows.
  const fluidShown = useFluidShown();
  const suspended = pathname === "/profile" && fluidShown;

  // The card intro covers /profile on a first visit. The map comes up under
  // it unseen, so it emerges again once the card has gone. Only when the
  // card actually played: CardIntroScreen also sends intro-done on every
  // arrival where it does not, and re-emerging then wiped the map the
  // visitor was gliding across.
  const pathRef = useRef(pathname);
  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);
  useEffect(() => {
    let cardShown = false;
    const onShown = () => {
      if (pathRef.current === "/profile") cardShown = true;
    };
    const onDone = () => {
      if (cardShown && pathRef.current === "/profile") {
        matrix.arriveAt = performance.now();
      }
      cardShown = false;
    };
    window.addEventListener("intro-shown", onShown);
    window.addEventListener("intro-done", onDone);
    return () => {
      window.removeEventListener("intro-shown", onShown);
      window.removeEventListener("intro-done", onDone);
    };
  }, []);

  useEffect(() => {
    if (suspended) return;
    // Hydration renders with the map on; the fluid room may already be the
    // saved choice. Do not build a scene that is about to be torn down.
    if (window.location.pathname === "/profile" && getFluidShown()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      powerPreference: "low-power",
    });
    if (!gl) return;

    // Must be asked for before compiling, or the #extension line is refused.
    const derivatives = !!gl.getExtension("OES_standard_derivatives");

    const vs = compile(gl, gl.VERTEX_SHADER, SURVEY_VERT);
    const hfs = compile(gl, gl.FRAGMENT_SHADER, SURVEY_HEIGHT_FRAG);
    const cfs = compile(gl, gl.FRAGMENT_SHADER, surveyContourFrag(derivatives));
    const heightProg = gl.createProgram();
    const contourProg = gl.createProgram();
    if (!vs || !hfs || !cfs || !heightProg || !contourProg) return;

    // One vertex buffer serves both programs, so pin the attribute slot.
    for (const [prog, fs] of [
      [heightProg, hfs],
      [contourProg, cfs],
    ] as const) {
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.bindAttribLocation(prog, 0, "aPos");
      gl.linkProgram(prog);
    }

    let disposed = false;
    let pollFrame = 0;
    let teardown: (() => void) | null = null;

    /**
     * Reading LINK_STATUS makes the main thread wait for the driver to finish
     * compiling and linking. On the home page that stall lands in the same
     * moment as the intro screen and its audio. KHR_parallel_shader_compile
     * lets us ask whether the link is finished rather than blocking until it
     * is, so the wait costs a frame or two of idle instead of a hitch.
     */
    const parallel = gl.getExtension("KHR_parallel_shader_compile") as {
      COMPLETION_STATUS_KHR: number;
    } | null;

    const start = () => {
      if (disposed) return;
      for (const [prog, fs] of [
        [heightProg, hfs],
        [contourProg, cfs],
      ] as const) {
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          console.warn("[matrix] survey shader failed:", gl.getShaderInfoLog(fs));
          return;
        }
      }

      // Fullscreen triangle.
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 3, -1, -1, 3]),
        gl.STATIC_DRAW,
      );
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      const loc = (prog: WebGLProgram, name: string) =>
        gl.getUniformLocation(prog, name);
      const hu = {
        res: loc(heightProg, "uRes"),
        low: loc(heightProg, "uLow"),
        dpr: loc(heightProg, "uDpr"),
        time: loc(heightProg, "uTime"),
        offset: loc(heightProg, "uOffset"),
        box: loc(heightProg, "uBox"),
        data: loc(heightProg, "uData"),
      };
      const cu = {
        res: loc(contourProg, "uRes"),
        low: loc(contourProg, "uLow"),
        dpr: loc(contourProg, "uDpr"),
        age: loc(contourProg, "uAge"),
        ink: loc(contourProg, "uInk"),
        accent: loc(contourProg, "uAccent"),
        amp: loc(contourProg, "uAmp"),
        rest: loc(contourProg, "uRest"),
        still: loc(contourProg, "uStill"),
        strength: loc(contourProg, "uStrength"),
        column: loc(contourProg, "uColumn"),
        fog: loc(contourProg, "uFog"),
        height: loc(contourProg, "uHeight"),
      };

      const makeTexture = (unit: number, filter: number) => {
        const tex = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return tex;
      };

      // Unit 0: the readout buffer. Unit 1: the height target, read texel by
      // texel (the packed height cannot be filtered by the hardware).
      const dataTex = makeTexture(0, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      const heightTex = makeTexture(1, gl.NEAREST);
      const fbo = gl.createFramebuffer();

      gl.useProgram(heightProg);
      gl.uniform1i(hu.data, 0);
      gl.useProgram(contourProg);
      gl.uniform1i(cu.height, 1);
      gl.uniform1f(cu.rest, REST);
      gl.uniform1f(cu.still, reducedMotion ? 1 : 0);

      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(0, 0, 0, 0);

      let low = [1, 1];
      // The haze strength the theme asks for, and where it has eased to.
      let fogTarget = 0.8;
      let fog = -1;
      // Something other than the clock changed; a held frame must redraw.
      let stale = true;

      const resize = () => {
        // Measure the canvas box, never window.innerHeight. On mobile the URL
        // bar collapses as you scroll, innerHeight changes with it, and sizing
        // from it reallocated the drawing buffer on nearly every scroll frame.
        // The element is pinned to 100lvh, which does not move.
        const cssW = canvas.clientWidth;
        const cssH = canvas.clientHeight;
        if (!cssW || !cssH) return;

        const dpr = Math.min(window.devicePixelRatio || 1, cssW < 768 ? 1 : 1.5);
        const w = Math.floor(cssW * dpr);
        const h = Math.floor(cssH * dpr);
        if (canvas.width === w && canvas.height === h) return;

        canvas.width = w;
        canvas.height = h;
        low = [Math.ceil(w / SURVEY_DOWNSAMPLE), Math.ceil(h / SURVEY_DOWNSAMPLE)];

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, heightTex);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          low[0],
          low[1],
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          null,
        );
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(
          gl.FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          gl.TEXTURE_2D,
          heightTex,
          0,
        );
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);

        const k = w / cssW;

        // The readout window: the right margin beside PageShell's column
        // (672 / 896 at lg / 1152 at xl, centred), at the buffer's 16:9,
        // centred vertically. Under ~160px of margin there is no room for a
        // landform to read as one and the window is switched off, which is
        // every phone and narrow laptop: the terrain is the whole field there.
        const colMax = cssW >= 1280 ? 1152 : cssW >= 1024 ? 896 : 672;
        const colRight = (cssW + Math.min(colMax, cssW)) / 2;
        const bx0 = colRight + 16;
        const bw = cssW - 16 - bx0;
        // The haze covers the reading column: PageShell's main inside its
        // 24px padding, and at xl past the telemetry rail's 10rem track and
        // 3rem gap. The falloff then carries it out across the rail and on
        // over most of the margin, so the rail's labels sit on a quieter field
        // without a box of their own. It has to be that long: where a patch
        // has surfaced in the margin its index lines are at full strength,
        // and a short ease from those down to the column's haze reads as a
        // wall however smooth the curve is.
        const frameLeft = (cssW - Math.min(colMax, cssW)) / 2 + 24;
        const colLeft = frameLeft + (cssW >= 1280 ? 160 + 48 : 0);
        const colRightIn = colRight - 24;
        const falloff = Math.min(400, Math.max(24, colLeft * 0.85));

        const box: [number, number, number, number] =
          bw >= 156
            ? [bx0 * k, (cssH / 2 - (bw * DATA_H) / DATA_W / 2) * k, bw * k, ((bw * DATA_H) / DATA_W) * k]
            : [0, 0, 0, 0];

        gl.useProgram(heightProg);
        gl.uniform2f(hu.res, w, h);
        gl.uniform2f(hu.low, low[0], low[1]);
        gl.uniform1f(hu.dpr, k);
        gl.uniform4f(hu.box, ...box);
        gl.useProgram(contourProg);
        gl.uniform2f(cu.res, w, h);
        gl.uniform2f(cu.low, low[0], low[1]);
        gl.uniform1f(cu.dpr, k);
        gl.uniform3f(cu.column, colLeft * k, colRightIn * k, falloff * k);
        stale = true;
      };
      resize();

      const sizeObserver = new ResizeObserver(resize);
      sizeObserver.observe(canvas);

      const applyTheme = () => {
        gl.useProgram(contourProg);
        gl.uniform3fv(cu.ink, readColor("--matrix-ink", [0.51, 0.52, 0.56]));
        gl.uniform3fv(
          cu.accent,
          readColor("--matrix-accent", [0.95, 0.33, 0.37]),
        );
        gl.uniform1f(cu.strength, readNumber("--matrix-strength", 0.6));
        // --fog is a percentage.
        fogTarget = readNumber("--fog", 80) / 100;
        if (fog < 0 || reducedMotion) fog = fogTarget;
        gl.uniform1f(cu.fog, fog);
        stale = true;
      };
      applyTheme();

      const themeObserver = new MutationObserver(() =>
        requestAnimationFrame(applyTheme),
      );
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["class"],
      });

      // Allocate once; stream updates. The score eases the field every frame,
      // so this path runs at 60fps and texImage2D would reallocate each call.
      const land = new Uint8Array(DATA_W * DATA_H);
      const scratch = new Float32Array(Math.max(DATA_W, DATA_H));
      blur(matrix.pixels, land, scratch);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, dataTex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.LUMINANCE,
        DATA_W,
        DATA_H,
        0,
        gl.LUMINANCE,
        gl.UNSIGNED_BYTE,
        land,
      );
      const uploadData = () => {
        blur(matrix.pixels, land, scratch);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, dataTex);
        gl.texSubImage2D(
          gl.TEXTURE_2D,
          0,
          0,
          0,
          DATA_W,
          DATA_H,
          gl.LUMINANCE,
          gl.UNSIGNED_BYTE,
          land,
        );
        matrix.dirty = false;
      };

      // Every start of the scene is a fresh arrival: the first load, and the
      // way back from /profile. PortraitScan restarts it as its fade begins.
      const t0 = performance.now();
      matrix.arriveAt = t0;

      const offset: [number, number] = [...regionRef.current];

      let frame = 0;
      let last = t0;
      let count = 0;

      const draw = (now: number) => {
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        count++;

        // Glide toward this route's region. Under reduced motion, jump.
        const [tx, ty] = regionRef.current;
        const gliding = Math.abs(tx - offset[0]) + Math.abs(ty - offset[1]) > 1e-4;
        if (gliding) {
          const k = reducedMotion ? 1 : 1 - Math.exp(-dt / GLIDE);
          offset[0] += (tx - offset[0]) * k;
          offset[1] += (ty - offset[1]) * k;
        }
        const dirty = matrix.dirty;
        if (dirty) uploadData();

        // Ease the haze to its target, the way the CSS ground used to
        // transition, rather than snapping when the scan ends.
        const hazing = Math.abs(fogTarget - fog) > 1e-3;
        if (hazing) fog += (fogTarget - fog) * (1 - Math.exp(-dt / 0.3));

        const age = Math.max(0, (now - matrix.arriveAt) / 1000);

        if (reducedMotion) {
          // A held map: redraw only when something actually changed.
          if (!gliding && !dirty && !stale) return;
        } else {
          // Once the map has arrived nothing moves faster than the drift, a
          // few pixels a second, and the score only renders readouts at
          // 20fps. Draw at 30 and give the GPU the rest back. Not keyed on
          // matrix.dirty: the score sets it every frame whether or not the
          // readout changed.
          const settling = age < SURVEY_ARRIVE + 0.5 || gliding || hazing || stale;
          if (!settling && count % 2 !== 0) return;
        }
        stale = false;

        // Pass 1: the land, into the height target.
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.viewport(0, 0, low[0], low[1]);
        gl.disable(gl.BLEND);
        gl.useProgram(heightProg);
        gl.uniform1f(hu.time, reducedMotion ? 0 : (now - t0) / 1000);
        gl.uniform2f(hu.offset, offset[0], offset[1]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        // Pass 2: the contours, onto the page.
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.enable(gl.BLEND);
        gl.useProgram(contourProg);
        gl.uniform1f(cu.age, age);
        gl.uniform1f(cu.fog, fog);
        gl.uniform1f(cu.amp, matrix.amp);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };

      const loop = (now: number) => {
        draw(now);
        frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);

      const onLost = (e: Event) => {
        e.preventDefault();
        cancelAnimationFrame(frame);
      };
      canvas.addEventListener("webglcontextlost", onLost);

      teardown = () => {
        cancelAnimationFrame(frame);
        sizeObserver.disconnect();
        themeObserver.disconnect();
        canvas.removeEventListener("webglcontextlost", onLost);
        gl.deleteFramebuffer(fbo);
        gl.deleteTexture(heightTex);
        gl.deleteTexture(dataTex);
        gl.deleteBuffer(buffer);
      };
    };

    const linked = (prog: WebGLProgram) =>
      !parallel || gl.getProgramParameter(prog, parallel.COMPLETION_STATUS_KHR);

    const awaitLink = () => {
      if (disposed) return;
      if (linked(heightProg) && linked(contourProg)) {
        start();
        return;
      }
      pollFrame = requestAnimationFrame(awaitLink);
    };
    awaitLink();

    return () => {
      disposed = true;
      cancelAnimationFrame(pollFrame);
      teardown?.();
      gl.deleteProgram(heightProg);
      gl.deleteProgram(contourProg);
      gl.deleteShader(vs);
      gl.deleteShader(hfs);
      gl.deleteShader(cfs);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [suspended, reducedMotion]);

  if (suspended) return null;

  // Keyed on the motion mode. Teardown loses the context for good, and a
  // canvas hands its lost context back on the next getContext, so a re-run
  // needs a fresh element. It always re-runs under reduced motion: the
  // server renders with it off and hydration turns it on.
  return (
    <canvas
      key={reducedMotion ? "still" : "live"}
      ref={canvasRef}
      aria-hidden="true"
      className="matrix-canvas survey-canvas fixed inset-x-0 top-0 -z-10 w-full pointer-events-none"
    />
  );
}
