"use client";

import { RefreshCw, WifiOff } from "lucide-react";

export default function GlobalError({ reset }: { reset: () => void }) {
  // Reload the document to recover from transient network failures and stale client assets.
  function refreshPage() {
    if (typeof window !== "undefined") {
      window.location.reload();
      return;
    }

    reset();
  }

  return (
    <html lang="en">
      <body className="min-h-svh bg-[#10120f] font-google-sans text-[#f3f1e8]">
        <main className="fixed inset-0 isolate flex min-h-svh items-center justify-center overflow-hidden bg-[#10120f] px-4 py-12">
          <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
            <div className="absolute -left-24 -top-24 size-96 rounded-full bg-neon-purple/35 blur-[110px]" />
            <div className="absolute -bottom-32 -right-20 size-[28rem] rounded-full bg-neon-magenta/20 blur-[120px]" />
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-0 bg-black/25 backdrop-blur-2xl"
          />

          <section
            aria-labelledby="global-error-title"
            className="relative z-10 w-full max-w-lg rounded-3xl border border-white/10 bg-[#17121f]/85 p-8 text-center shadow-[0_35px_110px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:p-10"
          >
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-neon-magenta/25 bg-neon-magenta/10 text-neon-magenta">
              <WifiOff aria-hidden="true" className="size-6" />
            </div>
            <p className="mt-6 text-xs font-semibold tracking-[0.2em] text-neon-magenta">
              TEMPORARY ERROR
            </p>
            <h1 id="global-error-title" className="mt-3 text-3xl font-bold">
              Something went wrong
            </h1>
            <p className="mt-3 text-sm leading-6 text-white/60">
              We couldn’t load this page. Check your internet connection, then refresh and try again.
            </p>
            <button
              className="mt-7 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-neon-purple px-5 text-sm font-semibold text-white transition-colors hover:bg-neon-magenta focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neon-magenta"
              onClick={refreshPage}
              type="button"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Refresh page
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
