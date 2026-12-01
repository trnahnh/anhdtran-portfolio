"use client";

import { useEffect } from "react";
import { audioUnlocked, prepareAudio, sharedAudioReady, unlockAudio } from "@/lib/audio";

/**
 * Unlocks the shared audio context at the visitor's first gesture, on any
 * page, so sounds that start later without one (the /profile card spin)
 * can still be heard on phones. See lib/audio.ts.
 *
 * Listens for the events browsers count as user activation: pointerdown
 * for a mouse, pointerup and touchend for a finger, keydown, and click as
 * a backstop. Renders nothing.
 *
 * The context itself is created earlier, at a quiet moment: creating one
 * opens the audio device, which froze the page for ~270ms on some PCs when
 * it happened inside the first click (usually the first page change). A
 * quiet moment is QUIET_AFTER_LOAD_MS after mount at the earliest, with no
 * input for QUIET_INPUT_MS, no intro on screen and the tab visible. A
 * gesture that comes first still creates it, as before.
 */
const EVENTS = ["pointerdown", "pointerup", "touchend", "keydown", "click"] as const;
// Input that means the visitor is busy; a freeze then would be felt.
const BUSY_EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"] as const;
const QUIET_AFTER_LOAD_MS = 2000;
const QUIET_INPUT_MS = 1000;
const RETRY_MS = 500;

export default function AudioUnlock() {
  useEffect(() => {
    const onGesture = () => {
      unlockAudio();
      // The unlock settles asynchronously; stop listening once it has.
      setTimeout(() => {
        if (audioUnlocked()) detach();
      }, 200);
    };
    const detach = () => {
      for (const e of EVENTS) document.removeEventListener(e, onGesture, true);
    };
    for (const e of EVENTS) document.addEventListener(e, onGesture, true);
    return detach;
  }, []);

  useEffect(() => {
    let lastInput = performance.now();
    let introBusy = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let idle = 0;
    let done = false;

    const onInput = () => {
      lastInput = performance.now();
    };
    const onShown = () => {
      introBusy = true;
    };
    const onDone = () => {
      introBusy = false;
    };

    const quiet = () =>
      !introBusy &&
      document.visibilityState === "visible" &&
      !document.documentElement.classList.contains("scanning") &&
      performance.now() - lastInput >= QUIET_INPUT_MS;

    const finish = () => {
      done = true;
      if (timer) clearTimeout(timer);
      if (idle && "cancelIdleCallback" in window) cancelIdleCallback(idle);
      for (const e of BUSY_EVENTS) window.removeEventListener(e, onInput, true);
      window.removeEventListener("intro-shown", onShown);
      window.removeEventListener("intro-done", onDone);
    };

    const attempt = () => {
      if (done) return;
      if (sharedAudioReady()) return finish();
      if (!quiet()) {
        timer = setTimeout(attempt, RETRY_MS);
        return;
      }
      const create = () => {
        if (done) return;
        // Input may have arrived while waiting for idle time.
        if (!quiet()) {
          timer = setTimeout(attempt, RETRY_MS);
          return;
        }
        prepareAudio();
        finish();
      };
      if ("requestIdleCallback" in window) {
        idle = requestIdleCallback(create, { timeout: 1000 });
      } else {
        create();
      }
    };

    for (const e of BUSY_EVENTS) {
      window.addEventListener(e, onInput, { capture: true, passive: true });
    }
    window.addEventListener("intro-shown", onShown);
    window.addEventListener("intro-done", onDone);
    timer = setTimeout(attempt, QUIET_AFTER_LOAD_MS);
    return finish;
  }, []);

  return null;
}
