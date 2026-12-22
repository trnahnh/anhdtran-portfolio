"use client";

import Image from "next/image";
import { useState } from "react";
import { Dumbbell, HeartPulse } from "lucide-react";
import UnderlineLink from "./UnderlineLink";
import NowPlaying from "./NowPlaying";
import SpotifyEmbed from "./SpotifyEmbed";
import QuotesSection from "./QuotesSection";
import ScrollReveal from "./ScrollReveal";
import TiltCard from "./TiltCard";
import LoadingPlaceholder from "./LoadingPlaceholder";
import FlightLog from "./flightlog/FlightLog";
import {
  PHOTO_HEIGHT,
  PHOTO_SIZES,
  PHOTO_WIDTH,
  PROFILE_PHOTOS,
} from "@/lib/profilePhotos";

const photos = PROFILE_PHOTOS;

// The lifting the gym photo hints at, made specific.
const clubs = [
  { name: "UC Powerlifting Team", href: "https://www.instagram.com/ucpowerlifting" },
  { name: "UC Bodybuilding Club", href: "https://www.instagram.com/uc_bodybuilding_club" },
];

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-lg font-medium">
      <span className="text-muted-foreground mr-2" aria-hidden="true">
        &#9670;
      </span>
      {children}
    </h2>
  );
}

function PhotoCard({
  src,
  alt,
  caption,
  priority,
}: {
  src: string;
  alt: string;
  caption: string;
  priority: boolean;
}) {
  const [loaded, setLoaded] = useState(false);

  return (
    <TiltCard className="relative group rounded-xl overflow-hidden">
      <LoadingPlaceholder loaded={loaded} />
      <Image
        src={src}
        alt={alt}
        width={PHOTO_WIDTH}
        height={PHOTO_HEIGHT}
        loading={priority ? "eager" : "lazy"}
        priority={priority}
        onLoad={() => setLoaded(true)}
        className={`relative w-full h-auto transition-all duration-500 group-hover:scale-105 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
        // See lib/profilePhotos for why these sizes.
        sizes={PHOTO_SIZES}
      />
      <div className="absolute inset-0 bg-linear-to-t from-black/60 to-transparent opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-300" />
      <p className="absolute bottom-3 left-3 right-3 text-xs text-white/90 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-300 leading-snug">
        {caption}
      </p>
    </TiltCard>
  );
}

export default function ProfileSection() {
  return (
    <>
      <section className="space-y-6">
        <div className="fade-in-up fade-in-up-delay-1">
          <SectionHeading>Beyond the Code</SectionHeading>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {photos.map(({ src, alt, caption }, i) => (
            <ScrollReveal key={src} delay={i * 100}>
              <PhotoCard
                src={src}
                alt={alt}
                caption={caption}
                priority={i === 0}
              />
            </ScrollReveal>
          ))}
        </div>

        <ScrollReveal delay={400}>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            {clubs.map(({ name, href }) => (
              <li key={name} className="flex items-center justify-center gap-2">
                <Dumbbell className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="text-center">
                  Active member &middot;{" "}
                  <UnderlineLink href={href} external className="whitespace-nowrap">
                    {name}
                  </UnderlineLink>
                </span>
              </li>
            ))}
            <li className="flex items-center justify-center gap-2">
              <HeartPulse className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="text-center">
                CPR/AED &amp; First Aid certified &middot;{" "}
                <UnderlineLink
                  href="/certifications/RedCrossCertificate_AD-20261007-5315113.PDF"
                  external
                  className="whitespace-nowrap"
                >
                  American Red Cross
                </UnderlineLink>
              </span>
            </li>
          </ul>
        </ScrollReveal>
      </section>

      <section className="space-y-6">
        <div className="fade-in-up fade-in-up-delay-2">
          <SectionHeading>Flight Log</SectionHeading>
        </div>
        <FlightLog />
      </section>

      <QuotesSection />

      <section className="fade-in-up fade-in-up-delay-3 space-y-6">
        <SectionHeading>Currently Playing</SectionHeading>
        <NowPlaying />
        <SpotifyEmbed />
      </section>
    </>
  );
}
