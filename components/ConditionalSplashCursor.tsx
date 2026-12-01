"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { useFluidShown } from "@/hooks/useFluidRoom";

const loadSplashCursor = () =>
  import("./SplashCursor").then((mod) => mod.SplashCursor);

const SplashCursor = dynamic(loadSplashCursor, { ssr: false });

/**
 * The fluid cursor is the /profile room's surface, and only that room's.
 *
 * It used to be mounted in the root layout, which put a second WebGL context
 * on every route — a 1,426-line fluid simulation competing for the GPU with
 * the instrument matrix that is supposed to be the site's one scene.
 * It is now mounted by app/profile/page.tsx alone.
 *
 * It only shows while the visitor has the fluid room switched on (the
 * droplet in the header, lib/fluidRoom); the map is /profile's default. The
 * code is fetched in idle time on arrival either way, so the first flip of
 * the toggle does not wait on the network.
 *
 * With reduced motion asked for, it never loads: a fluid that chases the
 * pointer is exactly the motion that setting exists to turn off.
 */
export default function ConditionalSplashCursor() {
  const [introActive, setIntroActive] = useState(false);
  const still = usePrefersReducedMotion();
  const fluidShown = useFluidShown();

  useEffect(() => {
    // CardIntroScreen owns the viewport on first visit; hold the cursor back
    // until it is done. Client-only: reads localStorage and matchMedia, so it
    // cannot run during SSR or in a lazy useState initialiser without a
    // hydration mismatch.
    const saved = localStorage.getItem("theme");
    const active = saved
      ? saved === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIntroActive(active);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    const idle = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 1500));
    idle(() => {
      loadSplashCursor();
    });
  }, []);

  useEffect(() => {
    const onShown = () => {
      setIntroActive(true);
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        loadSplashCursor();
      }
    };
    const onDone = () => setIntroActive(false);
    window.addEventListener("intro-shown", onShown);
    window.addEventListener("intro-done", onDone);
    return () => {
      window.removeEventListener("intro-shown", onShown);
      window.removeEventListener("intro-done", onDone);
    };
  }, []);

  if (introActive || still || !fluidShown) return null;
  // Its own layer at the fluid's height, so the crossfade (globals.css,
  // .room-layer) does not drop it under the page while it fades.
  return (
    <div className="room-layer fixed inset-0 z-200 pointer-events-none">
      <SplashCursor />
    </div>
  );
}
