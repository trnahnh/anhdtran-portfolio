"use client";

import { Fragment, useEffect, useState } from "react";
import Image from "next/image";
import { ExternalLink } from "lucide-react";
import CopyButton from "./CopyButton";
import { contacts } from "@/lib/data/contacts";

export default function ContactSection() {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const checkTheme = () => {
      setIsDark(document.documentElement.classList.contains("dark"));
    };

    checkTheme();

    const observer = new MutationObserver(() =>
      requestAnimationFrame(checkTheme),
    );
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => observer.disconnect();
  }, []);

  const getIconSrc = (contact: (typeof contacts)[0]) => {
    if (contact.iconLight && contact.iconDark) {
      return isDark ? contact.iconDark : contact.iconLight;
    }
    return contact.icon;
  };

  return (
    <section id="contact" className="fade-in-up fade-in-up-delay-3" data-matrix="idle" data-load="Contact">
      <h2 className="text-lg font-medium mb-4">
        <span className="text-muted-foreground mr-2" aria-hidden="true">
          &#9670;
        </span>
        Contact
      </h2>
      <div className="space-y-2 pl-6 sm:pl-7">
        {contacts.map((contact) => {
          const iconSrc = getIconSrc(contact);
          const isMailto = contact.href.startsWith("mailto:");
          return (
            <div
              key={contact.label}
              className="group relative isolate text-muted-foreground flex items-center rounded-lg p-2 -mx-2 transition-all duration-300 hover:shadow-depth hover-lift hover:bg-black/3 dark:hover:bg-white/3"
            >
              {/* The link's ::after covers the row, so the whole row is still
                  the target while the copy button sits beside it: a button
                  cannot go inside a link. */}
              <a
                href={contact.href}
                {...(!isMailto && {
                  target: "_blank",
                  rel: "noopener noreferrer",
                })}
                className="flex min-w-0 items-center after:absolute after:inset-0 after:rounded-lg interactive"
              >
                <span className="mr-2" aria-hidden="true">
                  &#8627;
                </span>
                {iconSrc && (
                  <Image
                    src={iconSrc}
                    alt={contact.label}
                    width={18}
                    height={18}
                    className="mr-2 transition-transform duration-300 group-hover:scale-110"
                  />
                )}
                <span className="text-foreground">{contact.label}:</span>
                {/* Above the ::after, so it keeps its own hover. */}
                <span className="ml-2 underline-link z-1">
                  {/* An address may break before its @, so on a phone it
                      wraps instead of running under the copy button. */}
                  {contact.value.split(/(?=@)/).map((part, i) => (
                    <Fragment key={part}>
                      {i > 0 && <wbr />}
                      {part}
                    </Fragment>
                  ))}
                  <ExternalLink className="inline-block w-3.5 h-3.5 ml-1 -mt-0.5" />
                </span>
              </a>
              {/* A handle alone is no use pasted, so profiles copy their URL. */}
              <CopyButton
                value={isMailto ? contact.value : contact.href}
                label={
                  isMailto ? "Copy email address" : `Copy ${contact.label} link`
                }
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
