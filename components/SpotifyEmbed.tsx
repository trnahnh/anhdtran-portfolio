"use client";

import { useEffect, useRef, useState } from "react";
import LoadingPlaceholder from "./LoadingPlaceholder";

// How far ahead of the viewport the player starts loading: about a screen.
const NEAR = "100% 0px";

/**
 * The playlist at the foot of /profile.
 *
 * The iframe is not rendered until the visitor scrolls within about a screen
 * of it. loading="lazy" was not enough: browsers start lazy iframes well
 * ahead of the fold, so Spotify's player loaded on arrival, and on iPhone,
 * where an embed shares the page's thread, its scripts stuttered the
 * page's arrival animations.
 */
export default function SpotifyEmbed() {
  const boxRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    if (!("IntersectionObserver" in window)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: NEAR },
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={boxRef}
      className="relative rounded-xl overflow-hidden"
      style={{ height: 352 }}
    >
      <LoadingPlaceholder loaded={loaded} />
      {near && (
        <iframe
          title="Spotify playlist"
          className="relative"
          style={{
            borderRadius: "12px",
            opacity: loaded ? 1 : 0,
            transition: "opacity 0.3s ease",
          }}
          src="https://open.spotify.com/embed/playlist/59J1xc7HyfCa3EusuWcPd8?utm_source=generator"
          width="100%"
          height="352"
          frameBorder="0"
          allowFullScreen
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          onLoad={() => setLoaded(true)}
        />
      )}
    </div>
  );
}
