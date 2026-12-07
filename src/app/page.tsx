import Link from "next/link";
import { Fete } from "@/components/fete";

const VS = [
  ["Pasting into ChatGPT", "The accounts stay on your computer. The sums are worked out, not guessed, and each point gives you a page and a rule. A chatbot is better at judging whether a paragraph is any good; this only finds it."],
  ["A printed checklist", "The free ones from ICAEW and HaysMac are thorough. This fills in the page numbers and does the adding, for the items it covers."],
  ["Ideagen Disclose", "Built for large firms, with the price on request. This is for one charity at a time."],
];

export default function Home() {
  return (
    <>
      <Fete />
      <section className="bg-deep pb-20 pt-24 text-white">
        <div className="wrap grid gap-x-12 gap-y-14 lg:grid-cols-[5fr_7fr]">
          <h2 className="display text-5xl">Why not just&hellip;</h2>
          <dl className="grid gap-8">{VS.map(([t, d]) => <div key={t} className="grid gap-2 sm:grid-cols-[12rem_1fr]"><dt className="display text-2xl text-sun">{t}</dt><dd className="text-blush">{d}</dd></div>)}</dl>
          <h2 className="display text-5xl">What it reads</h2>
          <div className="max-w-[62ch] space-y-4 text-blush">
            <p>Receipts and payments, or accruals under SORP 2019 and SORP 2026 tier 1, for trusts, associations, CIOs and charitable companies in England and Wales.</p>
            <p>It needs a PDF with real text. It can&rsquo;t read scans, Word files or Welsh, and doesn&rsquo;t cover Scotland, groups, or SORP tiers 2 and 3.</p>
            <p><Link className="text-sun underline" href="/method">How often it&rsquo;s wrong</Link></p>
          </div>
        </div>
      </section>
    </>
  );
}
