import type { Metadata, Viewport } from "next";
import { Familjen_Grotesk, Gloock, Spline_Sans_Mono } from "next/font/google";
import Link from "next/link";
import { NAME } from "@/site";
import "./globals.css";

const sans = Familjen_Grotesk({ subsets: ["latin"], variable: "--font-familjen" });
const gloock = Gloock({ subsets: ["latin"], weight: "400", variable: "--font-gloock" });
const mono = Spline_Sans_Mono({ subsets: ["latin"], variable: "--font-spline" });
const description = "For independent examiners in England and Wales. Find what's missing and what doesn't add up in a charity's accounts before you sign. The file stays on your computer.";
export const metadata: Metadata = { title: { default: NAME, template: `%s | ${NAME}` }, description, openGraph: { title: NAME, description, type: "website" } };
export const viewport: Viewport = { themeColor: "#ffb931" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`${sans.variable} ${gloock.variable} ${mono.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-white focus:p-3">Skip to content</a>
        <header className="no-print pointer-events-none absolute inset-x-0 top-0 z-10">
          <div className="wrap flex w-full items-center justify-between gap-3 py-3 [&>*]:pointer-events-auto [&>*]:rounded-full [&>*]:bg-white [&>*]:px-4 max-sm:[&>*]:px-3">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap font-semibold no-underline max-sm:text-[0.85rem]">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d="M3 13.5c2.2 1.4 3.6 3.2 4.6 5.6C10.4 12 14.6 7 21 3.4" fill="none" stroke="var(--color-violet)" strokeWidth="3" strokeLinecap="round" /></svg>
            {NAME}
          </Link>
          <nav className="flex gap-4" aria-label="Main">
            <Link className="inline-flex min-h-11 items-center underline max-sm:hidden" href="/check" aria-label="Check accounts">Check</Link>
            <Link className="inline-flex min-h-11 items-center underline" href="/method" aria-label="How well it works">Accuracy</Link>
          </nav>
          </div>
        </header>
        <main id="main" className="flex-1">{children}</main>
        <footer className="no-print w-full bg-deep pb-10 pt-8 text-[0.95rem] text-blush">
          <p className="wrap">This isn&rsquo;t an examination, an audit or advice, and it isn&rsquo;t connected with the Charity Commission. It misses things. The examiner decides and signs.</p>
        </footer>
      </body>
    </html>
  );
}
