"use client";

import Image from "next/image";
import { Heart, Mail } from "lucide-react";
import { useSyncExternalStore } from "react";


function subscribeToYearChange(onYearChange: () => void) {
  window.addEventListener("focus", onYearChange);
  return () => window.removeEventListener("focus", onYearChange);
}

export default function Footer() {
  const currentYear = useSyncExternalStore(
    subscribeToYearChange,
    () => new Date().getFullYear(),
    () => null,
  );

  return (
    <footer className="relative overflow-hidden border-t border-white/[0.08] bg-[#10120f] px-5 pb-8 pt-12 text-white sm:px-8 sm:pt-16 lg:px-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 size-72 -translate-x-1/2 rounded-full bg-neon-purple/[0.12] blur-[100px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-36 -right-24 size-80 rounded-full bg-neon-magenta/[0.06] blur-[110px]"
      />
      <div className="relative w-full">
        <div className="flex flex-col gap-8 border-b border-white/[0.08] pb-8 sm:flex-row sm:items-center sm:justify-between sm:pb-10">
          <div className="flex items-center gap-15">
            <div className="flex items-center">
              <Image
                alt="EasyPay"
                className="h-10 w-auto 2xl:h-12"
                height={48}
                src="/easypay-logo.svg"
                width={220}
              />
            </div>
            <div>
              <p className="text-xs text-white/40 text-nowrap">
                AI payments, with you in control.
              </p>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-fit sm:justify-end sm:gap-2">
            <a
              className="group inline-flex w-fit max-w-full items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.035] px-2 py-1.5 text-[11px] text-white/70 transition-colors hover:border-neon-magenta/40 hover:text-neon-magenta sm:gap-2 sm:px-3 sm:py-2 sm:text-xs"
              href="https://mail.google.com/mail/?view=cm&fs=1&to=maxwelldagadu02%40gmail.com"
              rel="noopener noreferrer"
              target="_blank"
            >
              <Mail aria-hidden="true" className="size-3 shrink-0 text-neon-purple sm:size-3.5" />
              <span className="break-all">maxwelldagadu02@gmail.com</span>
            </a>
            <a
              aria-label="Maxwell Dagadu on LinkedIn"
              className="group inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.035] px-2 py-1.5 text-[11px] text-white/70 transition-colors hover:border-neon-magenta/40 hover:text-neon-magenta sm:gap-2 sm:px-3 sm:py-2 sm:text-xs"
              href="https://www.linkedin.com/in/maxwell-dagadu-34a09641a/"
              rel="noopener noreferrer"
              target="_blank"
            >
              <svg aria-hidden="true" className="size-3 shrink-0 fill-current text-neon-purple sm:size-3.5" viewBox="0 0 24 24">
                <circle cx="6.5" cy="6.5" r="1.5" />
                <path d="M5 9.5h3v9H5zm5 0h3v1.3c.5-.9 1.5-1.6 3.1-1.6 3 0 3.9 1.8 3.9 4.7v4.6h-3v-4.1c0-1.4-.1-2.5-1.7-2.5s-2.3 1.1-2.3 2.5v4.1h-3z" />
              </svg>
              LinkedIn
            </a>
            <a
              aria-label="EasyPay on GitHub"
              className="group inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.035] px-2 py-1.5 text-[11px] text-white/70 transition-colors hover:border-neon-magenta/40 hover:text-neon-magenta sm:gap-2 sm:px-3 sm:py-2 sm:text-xs"
              href="https://github.com/maxwelldagadu/EasyPay"
              rel="noopener noreferrer"
              target="_blank"
            >
              <svg aria-hidden="true" className="size-3 shrink-0 fill-current text-neon-purple sm:size-3.5" viewBox="0 0 24 24">
                <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2.02c-3.2.7-3.87-1.36-3.87-1.36-.53-1.33-1.31-1.69-1.31-1.69-1.07-.73.08-.71.08-.71 1.18.08 1.8 1.21 1.8 1.21 1.05 1.8 2.76 1.28 3.43.98.11-.76.41-1.28.75-1.57-2.56-.29-5.25-1.28-5.25-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.77.11 3.06.74.81 1.19 1.84 1.19 3.1 0 4.43-2.7 5.4-5.27 5.69.42.36.79 1.06.79 2.14v3.18c0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
              </svg>
              GitHub
            </a>
          </div>
        </div>

        <div className="flex flex-col gap-4 pt-6 text-xs text-white/40 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Built with 
            <Heart aria-label="love" className="mx-1 inline size-3.5 fill-neon-magenta text-neon-magenta" /> 
            for a more thoughtful way to pay.
          </p>
          <p>
            © {currentYear ? `${currentYear} ` : ""}EasyPay. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
