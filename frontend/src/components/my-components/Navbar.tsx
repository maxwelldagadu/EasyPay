import Link from "next/link";
import Image from "next/image";

// Give visitors clear routes to the product story and account entry points.
export default function Navbar() {
  return (
    <nav className="absolute z-20 mx-auto flex w-full max-w-full items-center justify-between px-2 py-5 text-[#f3f1e8] sm:px-8 lg:px-12">
      <Link aria-label="EasyPay home" className="flex items-center gap-3" href="/">
        <Image
          alt="EasyPay"
          className="h-10 w-auto 2xl:h-12"
          height={48}
          priority
          src="/easypay-logo.svg"
          width={220}
        />
      </Link>

      <div className="flex items-center gap-3 capitalize md:text-lg text-nowrap">
        <Link className="px-3 py-2 text-sm font-semibold text-white transition-colors hover:text-white sm:inline-flex" href="/login">
          Sign in
        </Link>
        <Link
          className="inline-flex items-center  gap-2 rounded-full bg-neon-purple px-4 py-2.5 text-sm font-semibold text-white 
            transition-transform hover:scale-[1.03] sm:px-5"
          href="/register"
        >
          Get started
        </Link>
      </div>
    </nav>
  );
}