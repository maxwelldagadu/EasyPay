"use client";

import Image from "next/image";
import { Heart, Mail } from "lucide-react";
// Render the current year directly so the footer has no effect-driven state.



export default function Footer() {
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

          <a
            className="group inline-flex w-fit items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.035] px-4 py-2.5 text-sm text-white/70 transition-colors hover:border-neon-magenta/40 hover:text-neon-magenta"
            href="https://mail.google.com/mail/?view=cm&fs=1&to=maxwelldagadu02%40gmail.com"
            rel="noreferrer"
            target="_blank"
          >
            <Mail className="size-4 text-neon-purple" />
            maxwelldagadu02@gmail.com
            
          </a>
        </div>

        <div className="flex flex-col gap-4 pt-6 text-xs text-white/40 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Built with 
            <Heart aria-label="love" className="mx-1 inline size-3.5 fill-neon-magenta text-neon-magenta" /> 
            for a more thoughtful way to pay.
          </p>
          <p>
            © EasyPay. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
