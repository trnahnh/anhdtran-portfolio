import { getImageProps } from "next/image";

/**
 * /profile's photo grid, in one place, so the cards and the early fetch
 * below always ask for the same files.
 */
export const PROFILE_PHOTOS = [
  {
    src: "/profile/portrait.webp",
    alt: "Anh in a navy quarter-zip, smiling on a city street",
    caption: "The face of the operation.",
  },
  {
    src: "/profile/halloween.webp",
    alt: "Anh in a Halloween costume, arms crossed, outside a party lit in red",
    caption: "Full-stack by day, full-scare by night.",
  },
  {
    src: "/profile/tennis.webp",
    alt: "Anh mid-swing on a tennis court at night",
    caption: "Rallying between deployments.",
  },
  {
    src: "/profile/gym.webp",
    alt: "Anh and a friend taking a mirror selfie at the gym",
    caption: "PRs on the platform and the platform only.",
  },
];

export const PHOTO_WIDTH = 4000;
export const PHOTO_HEIGHT = 4000;

// Must track the reading column's real width. When PageShell widened to
// max-w-4xl at lg and max-w-6xl at xl, each grid cell went from ~306px to
// ~418px and ~442px while this still claimed 320px — so a 320px file was
// being stretched 1.31x and 1.38x. Values include headroom for the 1.05
// hover scale.
export const PHOTO_SIZES =
  "(max-width: 639px) 50vw, (max-width: 1023px) 340px, (max-width: 1279px) 450px, 480px";

let warmed = false;

/**
 * Start downloading the grid's photos ahead of a visit to /profile: called
 * when the Profile link is hovered, focused or touched. Each one goes
 * through an off-screen <img> with the cards' own srcset and sizes, so the
 * browser picks the same file the card will ask for and the card finds it
 * in the cache. Not a <link rel=preload>: a hover that never becomes a
 * click would leave the console complaining about unused preloads.
 */
export function warmProfilePhotos() {
  if (warmed || typeof window === "undefined") return;
  warmed = true;
  for (const photo of PROFILE_PHOTOS) {
    const { props } = getImageProps({
      src: photo.src,
      alt: "",
      width: PHOTO_WIDTH,
      height: PHOTO_HEIGHT,
      sizes: PHOTO_SIZES,
    });
    const img = new Image();
    img.decoding = "async";
    if (props.sizes) img.sizes = props.sizes;
    if (props.srcSet) img.srcset = props.srcSet;
    img.src = props.src;
  }
}
