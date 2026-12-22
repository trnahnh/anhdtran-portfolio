"use client";

import { useState } from "react";

/**
 * The pulsing block that stands in for a photo or embed while it loads.
 *
 * It holds still underneath while the content fades in over it (within the
 * 500ms delay) and only then leaves, so there is never a gap between the two.
 * Content must be positioned (`relative`) to sit above it. Once faded it
 * unmounts, so the pulse does not keep looping where nobody can see it.
 */
export default function LoadingPlaceholder({ loaded }: { loaded: boolean }) {
  const [gone, setGone] = useState(false);
  if (gone) return null;

  return (
    <div
      aria-hidden="true"
      onTransitionEnd={() => setGone(true)}
      className={`absolute inset-0 transition-opacity duration-300 ${
        loaded ? "opacity-0 delay-500" : ""
      }`}
    >
      <div className="h-full w-full bg-muted animate-pulse rounded-xl" />
    </div>
  );
}
