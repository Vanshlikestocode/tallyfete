import type { Metadata } from "next";
import { Flag, Scores } from "@/components/scores";
import { SRC } from "@/engine/rules";
import results from "@/results.json";
import first from "../../../evals/dev/first-run.json";

export const metadata: Metadata = { title: "How well it works" };
const t = results.total;
const SOURCES: [string, string][] = [["Income thresholds", SRC.thresholds], ["Examiners' Directions and guidance (CC32)", SRC.cc32], ["The Commission's scrutiny benchmark", SRC.bench], ["Trustees' annual report guidance", SRC.tar], ["Charities SORP", SRC.sorp]];

export default function Page() {
  return (
    <div className="wrap pb-20 pt-24">
      <h1 className="display text-[clamp(2.8rem,7vw,5.5rem)]">It misses things</h1>
      <p className="mt-4 max-w-[60ch] text-xl">We planted {t.planted} mistakes, one at a time, in the accounts of {results.charities} invented charities the checker had never seen.</p>
      <dl className="sheet mt-8 flex w-fit max-w-full flex-wrap gap-x-12 gap-y-4 px-7 py-6">
        {([["caught", "Caught", t.caught], ["hinted", "Hinted", t.hinted], ["missed", "Missed", t.missed]] as const).map(([k, w, n]) => <div key={k}><dt className="flex items-center gap-2"><Flag got={k} />{w}</dt><dd className="display text-6xl tabular-nums">{n}</dd></div>)}
        <div><dt className="flex min-h-7 items-center">False alarms</dt><dd className="display text-6xl tabular-nums">{t.alarms}</dd></div>
      </dl>
      <p className="mt-5 max-w-[70ch]"><b>Caught</b> means it said &ldquo;likely missing&rdquo; or &ldquo;doesn&rsquo;t add up&rdquo;. <b>Hinted</b> means it said &ldquo;couldn&rsquo;t tell&rdquo; and sent you to look. False alarms are from the {results.cleanDocuments} sets of accounts with nothing wrong: {t.alarms} in {t.clean} checks.</p>
      <p className="mt-3 max-w-[70ch]">Invented accounts are tidier than real ones, and a few per check is a small sample, so expect worse on yours. An earlier version, on different unseen accounts, caught {first.total.caught} of {first.total.planted} with {first.total.alarms} false alarms. We improved it on those, then wrote these new ones and scored them once, which gave the figures above. We&rsquo;ve since fixed some of what it missed, and haven&rsquo;t scored that.</p>

      <h2 className="display mb-5 mt-16 text-5xl">Check by check</h2>
      <Scores />

      <div className="mt-20 grid gap-12 lg:grid-cols-2">
        <section>
          <h2 className="display text-4xl">What it can&rsquo;t judge</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5">
            <li>Whether a paragraph is any good. It only finds that one is there.</li>
            <li>Whether the figures are true. It never sees the bank statements or receipts.</li>
            <li>Whether a signature is real.</li>
            <li>Tables it can&rsquo;t line up. It says so, and you add them up by hand.</li>
          </ul>
        </section>
        <section>
          <h2 className="display text-4xl">Where the rules come from</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5">{SOURCES.map(([n, u]) => <li key={u}><a className="underline" href={u} target="_blank" rel="noreferrer">{n}<span className="sr-only"> (opens in a new tab)</span></a></li>)}</ul>
          <p className="mt-4">We worked from the Commission&rsquo;s pages and the SORP. We haven&rsquo;t yet compared them with the 2026 regulations themselves.</p>
        </section>
        <section>
          <h2 className="display text-4xl">Your file</h2>
          <p className="mt-4">The PDF is read in your browser, and the site tells your browser to block anything from being sent elsewhere. Nothing is saved, so print the worksheet before you close the page.</p>
        </section>
      </div>
    </div>
  );
}
