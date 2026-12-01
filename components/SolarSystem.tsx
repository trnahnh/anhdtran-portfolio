"use client";

import { useEffect, useState } from "react";
import {
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { useFluidShown } from "@/hooks/useFluidRoom";

// Cursor parallax, in CSS px at the edge of the screen: the nearer the
// layer, the further it drifts against the pointer. Mouse and trackpad only;
// on a touchscreen a finger is usually scrolling, not pointing.
const DEPTH_STARS = 4;
const DEPTH_FLOATERS = 8;
const DEPTH_SOLAR = 14;

function withOpacity(rgba: string, opacity: number) {
  return rgba.replace(/,\s*[\d.]+\)$/, `, ${opacity})`);
}

const STARS = Array.from({ length: 80 }, (_, i) => ({
  id: i,
  cx: ((i * 47.3 + 11) % 100).toFixed(2),
  cy: ((i * 31.7 + 53) % 100).toFixed(2),
  r: [0.5, 0.8, 0.4, 1.1, 0.6, 0.3, 0.9][i % 7],
  delay: `${((i * 0.37) % 4).toFixed(2)}s`,
  duration: `${(((i * 0.53) % 2) + 2.5).toFixed(2)}s`,
}));

const PLANETS = [
  {
    id: 1,
    orbitR: 72,
    size: 10,
    speed: 9,
    color: "rgba(180,200,230,0.85)",
    dash: "2 3",
  },
  {
    id: 2,
    orbitR: 118,
    size: 15,
    speed: 17,
    color: "rgba(210,170,120,0.85)",
    dash: "3 4",
    hasRings: true,
  },
  {
    id: 3,
    orbitR: 170,
    size: 9,
    speed: 27,
    color: "rgba(140,175,220,0.85)",
    dash: "2 2",
  },
  {
    id: 4,
    orbitR: 228,
    size: 18,
    speed: 44,
    color: "rgba(155,205,155,0.85)",
    dash: "4 3",
  },
] as const;

const BG_FLOATERS = [
  {
    id: 1,
    left: "6%",
    top: "16%",
    size: 26,
    duration: 20,
    color: "rgba(180,200,230,0.3)",
  },
  {
    id: 2,
    left: "86%",
    top: "26%",
    size: 18,
    duration: 29,
    color: "rgba(210,170,120,0.3)",
  },
  {
    id: 3,
    left: "75%",
    top: "66%",
    size: 22,
    duration: 25,
    color: "rgba(140,175,220,0.3)",
  },
  {
    id: 4,
    left: "11%",
    top: "74%",
    size: 14,
    duration: 34,
    color: "rgba(155,205,155,0.3)",
  },
];

function SunSVG() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48">
      <circle cx="24" cy="24" r="22" fill="rgba(255,215,60,0.06)" />
      <circle
        cx="24"
        cy="24"
        r="20"
        fill="none"
        stroke="rgba(255,215,60,0.22)"
        strokeWidth="1"
        strokeDasharray="4 3"
      />
      <circle
        cx="24"
        cy="24"
        r="14"
        fill="none"
        stroke="rgba(255,215,60,0.38)"
        strokeWidth="1"
        strokeDasharray="2 2"
      />
      <circle cx="24" cy="24" r="9" fill="rgba(255,215,60,0.18)" />
      <circle cx="24" cy="24" r="5" fill="rgba(255,215,60,0.45)" />
    </svg>
  );
}

function PlanetSVG({
  size,
  color,
  dash,
  hasRings,
}: {
  size: number;
  color: string;
  dash: string;
  hasRings?: boolean;
}) {
  const r = size / 2;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{ overflow: "visible" }}
    >
      {hasRings && (
        <ellipse
          cx={r}
          cy={r}
          rx={size * 0.92}
          ry={size * 0.24}
          fill="none"
          stroke={withOpacity(color, 0.48)}
          strokeWidth="1"
          strokeDasharray="3 2"
        />
      )}
      <circle
        cx={r}
        cy={r}
        r={r - 1}
        fill={withOpacity(color, 0.11)}
        stroke={color}
        strokeWidth="1"
        strokeDasharray={dash}
      />
      <circle cx={r} cy={r} r={r * 0.42} fill={withOpacity(color, 0.08)} />
    </svg>
  );
}

/**
 * /profile's sky, part of its fluid room: shown only while the visitor has
 * the fluid cursor switched on (lib/fluidRoom). The map is the default.
 */
export default function SolarSystem() {
  const shown = useFluidShown();
  if (!shown) return null;
  // Its own layer, so the crossfade (globals.css, .room-layer) has something
  // to fade that the theme's opacity below does not also drive.
  return (
    <div className="room-layer fixed inset-0 z-1 pointer-events-none">
      <Sky />
    </div>
  );
}

function Sky() {
  const [scale, setScale] = useState(1);
  const [isDark, setIsDark] = useState(true);

  const { scrollY } = useScroll();
  const solarScrollY = useTransform(scrollY, [0, 1000], [0, -140]);
  const starsScrollY = useTransform(scrollY, [0, 1000], [0, -50]);
  const floatersScrollY = useTransform(scrollY, [0, 1000], [0, -90]);

  // The pointer, -1..1 across the screen, eased so the sky trails it.
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const spring = { stiffness: 50, damping: 18, mass: 0.8 };
  const px = useSpring(pointerX, spring);
  const py = useSpring(pointerY, spring);
  const drift = (depth: number) => (p: number) => -p * depth;
  const lift =
    (depth: number) =>
    ([scroll, p]: number[]) =>
      scroll - p * depth;
  const starsX = useTransform(px, drift(DEPTH_STARS));
  const starsY = useTransform([starsScrollY, py], lift(DEPTH_STARS));
  const floatersX = useTransform(px, drift(DEPTH_FLOATERS));
  const floatersY = useTransform([floatersScrollY, py], lift(DEPTH_FLOATERS));
  const solarX = useTransform(px, drift(DEPTH_SOLAR));
  const solarY = useTransform([solarScrollY, py], lift(DEPTH_SOLAR));

  // Reduced motion gets the same sky, held still: no orbits, no parallax.
  // The stars' twinkle is stopped in globals.css.
  const still = usePrefersReducedMotion();
  const spin = (deg: number) => (still ? undefined : { rotate: deg });

  useEffect(() => {
    if (still || !window.matchMedia("(pointer: fine)").matches) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      pointerX.set((e.clientX / window.innerWidth) * 2 - 1);
      pointerY.set((e.clientY / window.innerHeight) * 2 - 1);
    };
    // Off the window, the sky settles back to centre.
    const onLeave = () => {
      pointerX.set(0);
      pointerY.set(0);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [still, pointerX, pointerY]);

  useEffect(() => {
    const updateScale = () => {
      const w = window.innerWidth;
      // Outermost orbit diameter = 228 * 2 = 456px; fit within 85% of screen
      setScale(Math.min(1, (w * 0.85) / 456));
    };

    const updateTheme = () =>
      setIsDark(document.documentElement.classList.contains("dark"));

    updateScale();
    updateTheme();

    window.addEventListener("resize", updateScale, { passive: true });

    const observer = new MutationObserver(() =>
      requestAnimationFrame(updateTheme),
    );
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => {
      window.removeEventListener("resize", updateScale);
      observer.disconnect();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-1 pointer-events-none overflow-hidden transition-opacity duration-300"
      style={{ opacity: isDark ? 1 : 0 }}
      aria-hidden="true"
    >
      <motion.svg
        className="absolute inset-0 w-full h-full"
        style={{
          x: still ? 0 : starsX,
          y: still ? 0 : starsY,
          color: "var(--foreground)",
        }}
      >
        {STARS.map((s) => (
          <circle
            key={s.id}
            className="star-twinkle"
            cx={`${s.cx}%`}
            cy={`${s.cy}%`}
            r={s.r}
            fill="currentColor"
            style={{
              animation: `twinkle ${s.duration} ${s.delay} ease-in-out infinite`,
            }}
          />
        ))}
      </motion.svg>

      <motion.div
        className="absolute inset-0"
        style={{ x: still ? 0 : floatersX, y: still ? 0 : floatersY }}
      >
        {BG_FLOATERS.map((p) => (
          <motion.div
            key={p.id}
            className="absolute"
            style={{ left: p.left, top: p.top }}
            animate={spin(360)}
            transition={{
              duration: p.duration,
              repeat: Infinity,
              ease: "linear",
            }}
          >
            <PlanetSVG size={p.size} color={p.color} dash="3 4" />
          </motion.div>
        ))}
      </motion.div>

      <motion.div
        className="absolute"
        style={{
          left: "50%",
          top: "42%",
          x: still ? 0 : solarX,
          y: still ? 0 : solarY,
        }}
      >
        {/* All orbits share this anchor as (0,0) */}
        <div
          style={{
            position: "absolute",
            transform: `translate(-50%, -50%) scale(${scale})`,
            transformOrigin: "center center",
          }}
        >
          <div
            style={{
              position: "absolute",
              transform: "translate(-24px, -24px)",
            }}
          >
            <SunSVG />
          </div>

          {PLANETS.map((planet) => (
            <div
              key={planet.id}
              style={{
                position: "absolute",
                transform: "translate(-50%, -50%)",
              }}
            >
              <svg
                style={{
                  position: "absolute",
                  width: planet.orbitR * 2,
                  height: planet.orbitR * 2,
                  left: -planet.orbitR,
                  top: -planet.orbitR,
                  overflow: "visible",
                }}
              >
                <circle
                  cx={planet.orbitR}
                  cy={planet.orbitR}
                  r={planet.orbitR - 1}
                  fill="none"
                  stroke="var(--foreground)"
                  strokeOpacity={0.09}
                  strokeWidth="1"
                  strokeDasharray="5 5"
                />
              </svg>

              {/* Orbit wrapper – rotates to carry the planet */}
              <motion.div
                style={{
                  position: "absolute",
                  width: planet.orbitR * 2,
                  height: planet.orbitR * 2,
                  left: -planet.orbitR,
                  top: -planet.orbitR,
                }}
                animate={spin(360)}
                transition={{
                  duration: planet.speed,
                  repeat: Infinity,
                  ease: "linear",
                }}
              >
                {/* Planet – counter-rotates to stay upright */}
                <motion.div
                  style={{
                    position: "absolute",
                    top: -(planet.size / 2),
                    left: planet.orbitR - planet.size / 2,
                  }}
                  animate={spin(-360)}
                  transition={{
                    duration: planet.speed,
                    repeat: Infinity,
                    ease: "linear",
                  }}
                >
                  <PlanetSVG
                    size={planet.size}
                    color={planet.color}
                    dash={planet.dash}
                    hasRings={"hasRings" in planet ? planet.hasRings : false}
                  />
                </motion.div>
              </motion.div>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
