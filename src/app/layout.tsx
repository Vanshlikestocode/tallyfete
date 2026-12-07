import type { Metadata, Viewport } from "next";
import { Familjen_Grotesk, Spline_Sans_Mono } from "next/font/google";
import Link from "next/link";
import { NAME } from "@/site";
import "./globals.css";

const sans = Familjen_Grotesk({ subsets: ["latin"], variable: "--font-familjen" });
const mono = Spline_Sans_Mono({ subsets: ["latin"], variable: "--font-spline" });
const description = "For independent examiners in England and Wales. Find what's missing and what doesn't add up in a charity's accounts before you sign. The file stays on your computer.";
export const metadata: Metadata = { title: { default: NAME, template: `%s | ${NAME}` }, description, openGraph: { title: NAME, description, type: "website" } };
export const viewport: Viewport = { themeColor: "#c9ddcb" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`${sans.variable} ${mono.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-white focus:p-3">Skip to content</a>
        <header className="no-print wrap flex w-full flex-wrap items-center justify-between gap-x-6 py-3">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-lg font-semibold no-underline">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d="M3 13.5c2.2 1.4 3.6 3.2 4.6 5.6C10.4 12 14.6 7 21 3.4" fill="none" stroke="var(--color-violet)" strokeWidth="3" strokeLinecap="round" /></svg>
            {NAME}
          </Link>
          <nav className="flex gap-5" aria-label="Main">
            <Link className="inline-flex min-h-11 items-center underline" href="/check">Check accounts</Link>
            <Link className="inline-flex min-h-11 items-center underline" href="/method">How well it works</Link>
          </nav>
        </header>
        <main id="main" className="flex-1">{children}</main>
        <footer className="no-print wrap w-full pb-10 pt-16 text-[0.95rem] text-muted">
          <p className="max-w-[68ch]">This isn&rsquo;t an examination, an audit or advice, and it isn&rsquo;t connected with the Charity Commission. It misses things. The examiner decides and signs.</p>
        </footer>
      </body>
    </html>
  );
}
