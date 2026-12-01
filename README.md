# anhdtran.portfolio

> full-stack dev. powerlifting enthusiast. the most finance-bro tech bro you'll ever meet.

live at **[anhdtrn.com](https://anhdtrn.com)**

---

## what's in here

personal portfolio built with Next.js. nothing crazy, just a solar system, real-time hand tracking, a fluid simulation cursor, an interactive terminal, sfx typa thing, and a spotify widget. you know, the usual.

---

## stack

- **Next.js 16** + **React 19** + **TypeScript**
- **raw WebGL** — the home intro's point cloud and the survey map behind every page (`/profile` can swap it for its fluid room), no library, so the first paint stays light
- **Three.js** + **postprocessing** — 3D solar system with bloom, procedural textures, asteroid belt, shooting stars
- **MediaPipe Hands** — webcam hand tracking, pinch-to-zoom + open-hand swipe orbit control
- **Framer Motion** — page transitions + animations
- **Lenis** — smooth scroll with lerp-based interpolation
- **Tailwind CSS v4**
- **Spotify API** — now playing, because why not

---

## features

**`/`** — the instrument. a WebGL point cloud of my portrait gets scanned into existence by a line sweeping left to right, turns so you can see it's actually 3D (depth estimated from the one photo, lit from the upper left), then fades out as the page and the survey map underneath emerge: contour lines of a slowly drifting terrain you almost never fully see. patches of the land surface and sink back as they drift across the screen, like light moving through cloud, and the map runs on faintly under the content instead of stopping at it. each section raises its own readout as a landform in the right margin, summit traced in red, and every page sits on its own region of the same map, so navigating glides there. it owns the whole screen while it plays (the page is hidden underneath, not just covered, so nothing peeks through under Safari's bottom bar on iPhone), plays once per browser tab (a reload or coming back from another page does not replay it; the replay button in the header does), any tap or Enter/Esc/Space skips it, scanner tone synthesised in Web Audio when the browser allows sound. the cutout and depth map are built offline by `scripts/build-portrait-scan.py` (rembg + Depth Anything V2), so the page only ever loads a 50 KB PNG.

**`/profile`** — where it starts. 3D spinning matte black card intro (Amex Centurion / Chase Sapphire vibes) with gold borders, EMV chip, contactless icon, gradient blobs, tap-to-pay SFX, and fluid `clamp()`-based responsive scaling. dark mode only, click to skip. sits on the same survey map as every other page by default; the droplet in the header switches on the fluid room instead: the 2D solar system (drifting against your cursor at different depths on desktop), gradient blobs and the fluid cursor, crossfading so the two WebGL scenes never run at once. the choice is remembered per browser. bio, contact.

**the orange planet** *(easter egg, `/profile`)* — a live Three.js gas giant with rings drifts over the profile page, spinning up when you hover. click it and it dives into the screen: hyperspace streaks, a red flood, the Y Combinator sign drawing itself in light, then a match-cut into the real photo from YC Startup School 2026 and a stamp slamming down. the sound is all synthesised in Web Audio (a panning whoosh, a sub drop into a reverb tail, a flickering LED hum, a soft chord, the stamp's thud), so nothing extra downloads. the terminal has a hidden command that points you to it.

**`/space`** *(dark mode only)* — full 3D interactive solar system. all 8 planets with PBR materials, realistic axial tilts, Saturn's rings, procedural Sun/Jupiter/Earth/Saturn textures, animated comets, asteroid belt, shooting stars, nebula backdrop, and unreal bloom post-processing. orbit the solar system by dragging, swiping your hand (Iron Man style), or arrow keys. pinch or scroll to zoom. hover/tap planets for fun facts. hand tracking via webcam for simultaneous pinch-to-zoom + open-hand orbit. keyboard fallback (← → orbit, ↑ ↓ zoom, W/S tilt). press Esc to exit.

**`/terminal`** — macOS-style interactive terminal. browse the portfolio via CLI commands (`help`, `whoami`, `about`, `projects`, `experience`, `contact`, `skills`, `theme`, `clear`). boot sequence intro with typing SFX, arrow key history, tab completion, live Cincinnati timezone clock. light/dark mode adaptive. press Esc to exit.

**cursor** *(`/profile`, off by default)* — fluid WebGL simulation that follows your mouse around, switched on with the droplet in the header. feels good.

**smooth scroll** — lerp-based smooth scrolling via Lenis. adaptive touch/desktop tuning, disabled on immersive routes.

**footer** — live-ticking precise age counter with 15 decimal places. because why display a static number when you can watch yourself age in real time.

---

## acknowledgements

WebGL cursor fluid effect — **[Diwen Huang](https://github.com/diwenne)**
