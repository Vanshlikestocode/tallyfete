import Link from "next/link";
import { HeroSheet } from "@/components/hero-sheet";

const VS = [
  ["Pasting into ChatGPT", "The accounts stay on your computer. The sums are worked out, not guessed, and each point gives you a page and a paragraph. A chatbot is better at judging whether a paragraph is any good; this only finds it."],
  ["A printed checklist", "The free ones from ICAEW and HaysMac are thorough. This fills in the page numbers and does the casting, for the items it covers."],
  ["Ideagen Disclose", "Built for large firms, with the price on request. This is for one charity at a time."],
];

export default function Home() {
  return (
    <>
      <section className="wrap grid items-start gap-10 pb-16 pt-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:pt-12">
        <div className="lg:sticky lg:top-10">
          <h1 className="text-[clamp(2.4rem,5vw,3.9rem)]">Check the accounts before you sign them</h1>
          <p className="mt-5 max-w-[44ch] text-xl">For independent examiners of small charities in England and Wales. Upload the draft, and get a list of what&rsquo;s missing and what doesn&rsquo;t add up.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link className="btn" href="/check">Check accounts</Link>
            <Link className="btn quiet" href="/check?demo=rp">Try an invented charity</Link>
          </div>
          <p className="mt-5 max-w-[44ch] text-muted">The file isn&rsquo;t uploaded. It&rsquo;s read by your own browser and forgotten when you close the page.</p>
        </div>
        <HeroSheet />
      </section>

      <section className="bg-pad py-16">
        <div className="wrap grid gap-12 lg:grid-cols-[5fr_7fr]">
          <h2 className="text-4xl">What you get</h2>
          <dl className="grid gap-7">
            {[["Doesn't add up", "text-red", "Columns, cross-casts, opening and closing balances, last year's figures, notes against statements, and dates in the wrong order."],
              ["Likely missing", "text-brown", "Statements, notes and report contents the rules ask for, and wording your own report needs."],
              ["Couldn't tell", "text-slate", "Something close, or a table it couldn't read. It says so and leaves it to you."],
              ["Found", "text-violet", "Everything else, with the page, so you can read it and judge if it's enough."]].map(([t, c, d]) => (
              <div key={t} className="grid gap-1 border-t border-edge pt-3 sm:grid-cols-[11rem_1fr]"><dt className={`text-xl font-semibold ${c}`}>{t}</dt><dd>{d}</dd></div>
            ))}
            <div className="border-t border-edge pt-3">Then a worksheet with your own decisions on each point, to print or save for your file.</div>
          </dl>
        </div>
      </section>

      <section className="wrap grid gap-12 py-16 lg:grid-cols-[5fr_7fr]">
        <div>
          <h2 className="text-4xl">Covers both kinds of accounts</h2>
        </div>
        <div className="max-w-[62ch] space-y-4">
          <p>Receipts and payments, and accruals under SORP 2019 or SORP 2026 tier 1, for trusts, associations, CIOs and charitable companies. Four questions pick the rules, including the limits that changed for years ending on or after 30 September 2026.</p>
          <p>It needs a PDF with real text. It can&rsquo;t read scans, Word files or Welsh, and it doesn&rsquo;t cover Scotland, group accounts or SORP tiers 2 and 3.</p>
          <p><Link className="underline" href="/method">How often it&rsquo;s wrong, check by check</Link></p>
        </div>
      </section>

      <section className="bg-deep py-16 text-white">
        <div className="wrap grid gap-12 lg:grid-cols-[5fr_7fr]">
          <div>
            <h2 className="text-4xl">£15 a report</h2>
            <p className="mt-4 max-w-[38ch] text-lilac">That&rsquo;s the planned price. Payment isn&rsquo;t built yet, so for now it&rsquo;s free.</p>
          </div>
          <dl className="grid gap-7">
            {VS.map(([t, d]) => <div key={t} className="grid gap-1 border-t border-lilac/40 pt-3 sm:grid-cols-[11rem_1fr]"><dt className="font-semibold">{t}</dt><dd className="text-lilac">{d}</dd></div>)}
          </dl>
        </div>
      </section>
    </>
  );
}
