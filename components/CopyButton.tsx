"use client";

import { useEffect, useRef, useState } from "react";
import { Copy } from "lucide-react";

const RESET_MS = 2000;

/**
 * Copies `value`. The copy icon blurs into a check that draws itself, then
 * comes back. The check shows only once the browser confirms the copy, so a
 * blocked clipboard never reads as a success.
 */
export default function CopyButton({
  value,
  label,
}: {
  value: string;
  label: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      return;
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), RESET_MS);
  };

  return (
    <>
      <button
        type="button"
        onClick={copy}
        aria-label={label}
        title={label}
        className="relative z-1 -my-2 ml-1 shrink-0 cursor-pointer rounded-md p-2 transition-colors hover:text-foreground interactive"
      >
        <span className="icon-swap">
          <Copy className="h-4 w-4" data-shown={!copied} aria-hidden="true" />
          {/* Lucide's check, reversed so it draws from the short stroke. */}
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4 text-foreground"
            data-shown={copied}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path className="check-draw" d="m4 12 5 5L20 6" pathLength={1} />
          </svg>
        </span>
      </button>
      <span role="status" className="sr-only">
        {copied ? "Copied" : ""}
      </span>
    </>
  );
}
