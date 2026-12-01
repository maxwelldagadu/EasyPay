import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Page not found | EasyPay",
  description: "The page you requested could not be found."
};

export default function NotFound() {
  // Give invalid or retired URLs a clear way back to EasyPay's public home page.
  return (
    <main className="flex min-h-svh items-center justify-center bg-[#10120f] px-4 py-16 font-google-sans text-[#f3f1e8]">
      <section className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#17121f] p-8 text-center 
                          shadow-[0_35px_110px_rgba(0,0,0,0.42)] sm:p-10">
        <p className="text-sm font-semibold tracking-[0.2em] text-neon-magenta">404</p>
        <h1 className="mt-3 text-3xl font-bold">Page not found</h1>
        <p className="mt-3 text-sm leading-6 text-white/55">
          Oooops! The page you're looking for doesn't exist.
        </p>
        <Link
          className="mt-7 inline-flex h-11 items-center gap-2 rounded-xl bg-neon-purple px-5 text-sm font-semibold
                   text-white transition-colors hover:bg-neon-magenta focus-visible:outline-2 focus-visible:outline-offset-4
                   focus-visible:outline-neon-magenta"
          href="/dashboard"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Go Back
        </Link>
      </section>
    </main>
  );
}
