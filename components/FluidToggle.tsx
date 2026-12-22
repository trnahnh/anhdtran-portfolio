"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Droplet } from "lucide-react";
import { useMounted } from "@/hooks/useMounted";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { useFluidWanted } from "@/hooks/useFluidRoom";
import { setFluid } from "@/lib/fluidRoom";

// Set once the droplet has pulsed for a visitor, or once they have used it.
const HINT_KEY = "fluid-hint-seen";
// After the card intro (or arrival, when there is none), before the pulse.
const HINT_DELAY_MS = 700;
const HINT_FALLBACK_MS = 1400;

/**
 * The droplet in the header on /profile: switches the page between the
 * survey map (off, the default) and the fluid room, the solar system with
 * the colourful fluid cursor (on). See lib/fluidRoom.
 *
 * Off is an outline, on is filled, in the header's own ink. On a
 * visitor's first visit it pulses twice once the card intro is out of the
 * way, so the room can be found, and never again. Not offered under reduced
 * motion, where the fluid never loads.
 */
export default function FluidToggle() {
  const pathname = usePathname();
  const mounted = useMounted();
  const still = usePrefersReducedMotion();
  const on = useFluidWanted();
  const [pulse, setPulse] = useState(false);

  const offered = pathname === "/profile" && !still;

  useEffect(() => {
    if (!offered) return;
    try {
      if (localStorage.getItem(HINT_KEY)) return;
    } catch {
      return;
    }

    let busy = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = (ms: number) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (busy) return;
        setPulse(true);
        try {
          localStorage.setItem(HINT_KEY, "1");
        } catch {}
      }, ms);
    };
    const onShown = () => {
      busy = true;
      if (timer) clearTimeout(timer);
    };
    const onDone = () => {
      busy = false;
      schedule(HINT_DELAY_MS);
    };
    window.addEventListener("intro-shown", onShown);
    window.addEventListener("intro-done", onDone);
    // The card announces itself only if it plays; without it, this is
    // what starts the pulse.
    schedule(HINT_FALLBACK_MS);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("intro-shown", onShown);
      window.removeEventListener("intro-done", onDone);
    };
  }, [offered]);

  if (!offered) return null;
  if (!mounted) return <div className="w-9 h-9" />;

  const toggle = () => {
    setPulse(false);
    try {
      localStorage.setItem(HINT_KEY, "1");
    } catch {}
    setFluid(!on);
  };

  // Dressed exactly like the theme and replay buttons beside it: the same
  // icon set and weight, the same colour, the browser's own hover label.
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? "Turn fluid cursor off" : "Turn fluid cursor on"}
      title={on ? "Fluid cursor: on" : "Fluid cursor: off"}
      className={`p-2 rounded-full transition-colors hover:bg-muted interactive ${
        pulse ? "fluid-hint" : ""
      }`}
      onAnimationEnd={() => setPulse(false)}
    >
      {/* Always filled, faded by opacity: `none` to a colour cannot animate. */}
      <Droplet
        className="w-5 h-5 transition-[fill-opacity] duration-[var(--dur-tap)]"
        fill="currentColor"
        style={{ fillOpacity: on ? 1 : 0 }}
      />
    </button>
  );
}
