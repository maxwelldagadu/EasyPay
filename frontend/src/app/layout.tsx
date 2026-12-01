import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "EasyPay",
  description: "AI-powered testnet USDC payment platform for fast and easy transactions.",
  icons: {
    icon: "/easypay-icon.svg",
    shortcut: "/easypay-icon.svg",
    apple: "/easypay-icon.svg",
  },
};

// Apply shared font assets and document metadata to every route.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#10120f]">{children}</body>
    </html>
  );
}
