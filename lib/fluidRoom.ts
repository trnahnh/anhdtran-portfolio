/**
 * Which background /profile shows: the survey map (the default, the same as
 * every other page) or the fluid room (the solar system, the gradient blobs
 * and the colourful fluid cursor). The visitor flips it with the droplet in
 * the header, and the choice is remembered in localStorage.
 *
 * Two values, because the switch is a crossfade:
 *
 *   wanted  what the toggle says. Changes the moment it is pressed, so the
 *           icon answers at once.
 *   shown   what is mounted. Changes only once the old background has faded
 *           out, so the map and the fluid never run at the same time: they
 *           are both WebGL scenes, and a phone's GPU should only ever be
 *           carrying one of them.
 *
 * The gate script in app/layout.tsx sets html.fluid-on before first paint
 * when the saved choice is on, so a reload opens in the right room. Reduced
 * motion never gets the fluid: the gate leaves the class off, and the toggle
 * is not offered.
 */

// Not "fluid-cursor": a rejected earlier build saved its own toggle under
// that name, and a browser still carrying "on" from it would open /profile
// in the fluid room. A fresh key starts everyone off.
export const FLUID_KEY = "profile-fluid";
const ON_CLASS = "fluid-on";
// On <html> while the outgoing background fades (globals.css).
const LEAVING_CLASS = "room-leaving";
export const ROOM_FADE_MS = 300;

let shown: boolean | null = null;
let wanted: boolean | null = null;
const listeners = new Set<() => void>();
let pending: ReturnType<typeof setTimeout> | null = null;

function initial() {
  return document.documentElement.classList.contains(ON_CLASS);
}

export function subscribeFluid(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function getFluidShown() {
  if (shown === null) shown = initial();
  return shown;
}

export function getFluidWanted() {
  if (wanted === null) wanted = initial();
  return wanted;
}

export function getFluidServer() {
  return false;
}

function notify() {
  listeners.forEach((l) => l());
}

export function setFluid(on: boolean) {
  if (on === getFluidWanted()) return;
  wanted = on;
  try {
    localStorage.setItem(FLUID_KEY, on ? "on" : "off");
  } catch {}
  notify();

  const html = document.documentElement;
  if (pending) clearTimeout(pending);
  html.classList.add(LEAVING_CLASS);
  pending = setTimeout(() => {
    pending = null;
    shown = on;
    html.classList.toggle(ON_CLASS, on);
    notify();
    // Let React swap the layers before the outgoing rule is lifted, so the
    // old one never fades back up for a frame on its way out.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!pending) html.classList.remove(LEAVING_CLASS);
      }),
    );
  }, ROOM_FADE_MS);
}
