"use client";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";
import demo from "@/demo.json";
import { check, type Finding, type Result, type Status } from "@/engine/checks";
import { MAX_PAGES, readPdf, type PdfDoc } from "@/engine/read";
import { problems, type Answers } from "@/engine/rules";
import { bytesOf, fingerprint, openPdf } from "./open-pdf";
import { PageView } from "./page-view";
import { Worksheet } from "./worksheet";

export const STATUS: Record<Status, { word: string; tone: string; mark: string }> = {
  sums: { word: "Doesn't add up", tone: "text-red", mark: "○" },
  missing: { word: "Likely missing", tone: "text-brown", mark: "□" },
  unsure: { word: "Couldn't tell", tone: "text-slate", mark: "?" },
  seen: { word: "Found", tone: "text-violet", mark: "✓" },
};
export const ORDER: Status[] = ["sums", "missing", "unsure", "seen"];
export type Decision = { what: "" | "fix" | "ok"; note: string };
export type Run = { name: string; sha: string; answers: Answers; result: Result; pages: number; doc: PDFDocumentProxy; demo: boolean };
const DEMOS = { rp: "Receipts and payments", accruals: "Accruals, charitable company" } as const;

export function Checker() {
  const [run, setRun] = useState<Run | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const alive = useRef(0);

  async function go(file: File, answers: Answers, isDemo = false) {
    const mine = ++alive.current;
    setBusy(true); setError("");
    try {
      const bytes = await bytesOf(file), sha = await fingerprint(bytes), doc = await openPdf(bytes);
      const pages = await readPdf(doc as unknown as PdfDoc);
      if (mine !== alive.current) { doc.destroy(); return; }
      if (pages.every((p) => !p.readable)) { doc.destroy(); throw new Error("Couldn't read any text in that PDF. It's probably a scan. Ask the treasurer for the version saved from Word or Excel."); }
      setRun({ name: file.name, sha, answers, result: check(pages, answers), pages: doc.numPages, doc, demo: isDemo });
      scrollTo({ top: 0 });
    } catch (e) { if (mine === alive.current) setError((e as Error).message || "Something went wrong reading that file."); }
    finally { if (mine === alive.current) setBusy(false); }
  }
  async function goDemo(which: keyof typeof DEMOS) {
    try {
      const r = await fetch(`/demo/${which}.pdf`); if (!r.ok) throw new Error();
      await go(new File([await r.blob()], which === "rp" ? "Harrowmere Open Door.pdf" : "Saddlers Yard Mentoring.pdf"), demo[which] as Answers, true);
    } catch { setError("The demo didn't load. Try again."); }
  }
  const started = useRef(false);
  useEffect(() => {
    const d = new URLSearchParams(location.search).get("demo");
    if (!started.current && (d === "rp" || d === "accruals")) { started.current = true; void goDemo(d); }
  });

  if (run) return <Results key={run.sha} run={run} onDone={() => { run.doc.destroy(); setRun(null); history.replaceState(null, "", "/check"); scrollTo({ top: 0 }); }} />;
  return <Start busy={busy} error={error} onGo={go} onDemo={goDemo} />;
}

function Start({ busy, error, onGo, onDemo }: { busy: boolean; error: string; onGo: (f: File, a: Answers) => void; onDemo: (d: keyof typeof DEMOS) => void }) {
  const [file, setFile] = useState<File | null>(null), [over, setOver] = useState(false), [bad, setBad] = useState<string[]>([]);
  const [big, setBig] = useState(false);
  const errRef = useRef<HTMLDivElement>(null);
  const shown = [...bad, ...(error ? [error] : [])];
  useEffect(() => { if (shown.length) errRef.current?.focus(); }, [shown.length, error]);

  function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const income = String(d.get("income") ?? "").replace(/[£,\s]/g, "");
    const a: Answers = { kind: String(d.get("kind")) as Answers["kind"], start: String(d.get("start")), end: String(d.get("end")), income: income === "" ? NaN : Number(income), bigAssets: d.get("assets") === "on" };
    const p = problems(a); if (!file) p.unshift("Choose the accounts PDF."); if (!d.get("kind")) p.push("Say what type of charity it is.");
    setBad(p); if (!p.length && file) onGo(file, a);
  }
  return (
    <div className="wrap pb-10 pt-4">
      <h1 className="text-5xl">Check accounts</h1>
      {shown.length > 0 && <div ref={errRef} tabIndex={-1} role="alert" className="sheet mt-6 max-w-3xl border-l-4 border-red p-4">{shown.map((x) => <p key={x}>{x}</p>)}</div>}
      <form onSubmit={submit} noValidate className="mt-8 grid gap-8 lg:grid-cols-[1fr_1fr]">
        <div>
          <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) setFile(f); }}
            className={`sheet flex min-h-72 cursor-pointer flex-col items-start justify-end gap-1 p-6 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-violet ${over ? "bg-lilac" : ""}`}
            style={{ backgroundImage: over ? undefined : "repeating-linear-gradient(to bottom, transparent 0 27px, var(--color-pad) 27px 28px)" }}>
            <span className="max-w-full bg-paper text-2xl font-semibold [overflow-wrap:anywhere]">{file ? file.name : "Choose the accounts PDF"}</span>
            <span className="bg-paper text-muted">{file ? "Click to choose a different one" : "or drop it here. It stays on this computer."}</span>
            <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          <div className="mt-6">
            <p className="font-semibold">No accounts to hand?</p>
            <p className="text-muted">These two charities are invented, with mistakes put in on purpose.</p>
            <div className="mt-3 flex flex-wrap gap-3">{(Object.keys(DEMOS) as (keyof typeof DEMOS)[]).map((d) => <button key={d} type="button" disabled={busy} className="btn quiet" onClick={() => onDemo(d)}>{DEMOS[d]}</button>)}</div>
          </div>
        </div>
        <div className="grid content-start gap-5">
          <fieldset>
            <legend className="font-semibold">Type of charity</legend>
            {[["unincorporated", "Trust or unincorporated association"], ["cio", "Charitable incorporated organisation (CIO)"], ["company", "Charitable company"]].map(([v, t]) => (
              <label key={v} className="flex min-h-11 cursor-pointer items-center gap-3"><input type="radio" name="kind" value={v} className="size-5 accent-violet" />{t}</label>
            ))}
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="font-semibold">First day of the year<input className="field mt-1 font-normal" type="date" name="start" /></label>
            <label className="font-semibold">Last day of the year<input className="field mt-1 font-normal" type="date" name="end" /></label>
          </div>
          <div>
            <label className="font-semibold" htmlFor="income">Gross income for the year, in pounds</label>
            <p id="income-help" className="text-[0.95rem] text-muted">Leave out loans, endowment received, and money from selling investments or assets.</p>
            <input id="income" aria-describedby="income-help" className="field fig mt-1" inputMode="decimal" name="income" autoComplete="off" onChange={(e) => setBig(Number(e.target.value.replace(/[£,\s]/g, "")) > 250_000)} />
          </div>
          {big && <label className="flex items-start gap-3"><input type="checkbox" name="assets" className="mt-1 size-5 accent-violet" /><span>Gross assets are over £3.26 million (over £5 million if the year ends on or after 30 September 2026)</span></label>}
          <button className="btn justify-self-start" disabled={busy}>{busy ? "Reading…" : "Check the accounts"}</button>
          <p role="status" className="sr-only">{busy ? "Reading the accounts" : ""}</p>
        </div>
      </form>
    </div>
  );
}

function Results({ run, onDone }: { run: Run; onDone: () => void }) {
  const { result: r } = run;
  const [page, setPage] = useState(r.findings.find((f) => f.status === "sums" && f.page)?.page ?? r.findings.find((f) => f.page)?.page ?? 1);
  const [decided, setDecided] = useState<Record<number, Decision>>({});
  const head = useRef<HTMLHeadingElement>(null), view = useRef<HTMLDivElement>(null);
  useEffect(() => { head.current?.focus(); }, []);
  const list = r.findings.map((f, i) => ({ f, i }));
  const count = (s: Status) => list.filter((x) => x.f.status === s).length;
  const show = (p: number) => { setPage(p); if (innerWidth < 1024) view.current?.scrollIntoView({ block: "start" }); };

  return (
    <>
      <div className="no-print wrap pb-6 pt-2">
        <h1 ref={head} tabIndex={-1} className="text-4xl outline-none [overflow-wrap:anywhere]">{run.name}</h1>
        <p className="mt-2 max-w-[75ch]">{run.demo && "This charity is invented. "}Checked as {r.basis === "rp" ? "receipts and payments" : r.basis === "accruals" ? `accruals, SORP ${r.profile.sorp}` : "accounts of an unknown kind"}. {r.cast > 0 && `${r.cast} ${r.cast === 1 ? "figure" : "figures"} ticked.`} Nothing here means the accounts are right: it misses things, so read them yourself.</p>
        {r.unreadable.length > 0 && <p role="alert" className="sheet mt-4 max-w-3xl border-l-4 border-slate p-4">Couldn&rsquo;t read page {r.unreadable.join(", ")}. {r.unreadable.length > 1 ? "They may be scans" : "It may be a scan"}, so anything on {r.unreadable.length > 1 ? "those pages" : "that page"} wasn&rsquo;t checked.</p>}
        {run.pages > MAX_PAGES && <p role="alert" className="sheet mt-4 max-w-3xl border-l-4 border-slate p-4">Only the first {MAX_PAGES} pages were read.</p>}
        <ul className="mt-5 flex flex-wrap gap-x-8 gap-y-2">{ORDER.map((s) => <li key={s}><a className={`inline-flex min-h-11 items-baseline gap-2 no-underline hover:underline ${STATUS[s].tone}`} href={`#${s}`}><span className="text-3xl font-semibold tabular-nums">{count(s)}</span>{STATUS[s].word.toLowerCase()}</a></li>)}</ul>
        <div className="mt-3 flex flex-wrap gap-3"><button className="btn" onClick={() => print()}>Print or save the worksheet</button><button className="btn quiet" onClick={onDone}>Check another</button></div>
      </div>

      <div className="no-print wrap grid items-start gap-8 lg:grid-cols-[minmax(0,6fr)_minmax(0,7fr)]">
        <div ref={view} className="scroll-mt-2 lg:sticky lg:top-3 lg:max-h-[calc(100dvh-1.5rem)] lg:overflow-auto" tabIndex={0} role="region" aria-label="The accounts">
          <div className="mb-2 flex items-center justify-between gap-2">
            <button className="btn quiet min-w-12 px-3" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}>‹</button>
            <span aria-live="polite">Page {page} of {run.pages}</span>
            <button className="btn quiet min-w-12 px-3" aria-label="Next page" disabled={page >= run.pages} onClick={() => setPage(page + 1)}>›</button>
          </div>
          <PageView doc={run.doc} page={page} marks={r.marks} />
        </div>
        <div className="grid gap-10">
          {ORDER.filter(count).map((s) => {
            const rows = list.filter((x) => x.f.status === s).map(({ f, i }) => <Row key={i} f={f} d={decided[i]} onShow={show} onDecide={(d) => setDecided((o) => ({ ...o, [i]: d }))} />);
            return (
              <section key={s} id={s} aria-label={STATUS[s].word} className="scroll-mt-3">
                {s === "seen" ? <details><summary className={`cursor-pointer text-2xl font-semibold ${STATUS[s].tone}`}>Found ({count(s)})</summary><ul className="sheet mt-3 divide-y divide-rule">{rows}</ul></details>
                  : <><h2 className={`text-2xl ${STATUS[s].tone}`}>{STATUS[s].word}</h2><ul className="sheet mt-3 divide-y divide-rule">{rows}</ul></>}
              </section>
            );
          })}
        </div>
      </div>
      <Worksheet run={run} decided={decided} />
    </>
  );
}

function Row({ f, d, onShow, onDecide }: { f: Finding; d?: Decision; onShow: (p: number) => void; onDecide: (d: Decision) => void }) {
  const v = d ?? { what: "", note: "" };
  return (
    <li className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-lg leading-snug"><span aria-hidden className={`mr-2 ${STATUS[f.status].tone}`}>{STATUS[f.status].mark}</span>{f.title}</h3>
          <p className="mt-1">{f.say}</p>
          {f.quote && <blockquote className="mt-2 border-l-2 border-rule pl-3 text-[0.95rem] text-muted [overflow-wrap:anywhere]">{f.quote}</blockquote>}
          <p className="mt-2 text-[0.95rem]"><a className="text-violet underline" href={f.rule.url} target="_blank" rel="noreferrer">{f.rule.ref}<span className="sr-only"> (opens in a new tab)</span></a></p>
        </div>
        {f.page && <button className="min-h-11 shrink-0 cursor-pointer rounded-[4px] border-[1.5px] border-violet px-3 font-semibold text-violet hover:bg-pad" onClick={() => onShow(f.page!)}>Page {f.page}</button>}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5">
        {([["fix", "Needs fixing"], ["ok", "Not a problem"]] as const).map(([k, t]) => (
          <button key={k} aria-pressed={v.what === k} aria-label={`${t}: ${f.title}`} onClick={() => onDecide({ ...v, what: v.what === k ? "" : k })} className="inline-flex min-h-11 cursor-pointer items-center underline decoration-1 underline-offset-4 aria-pressed:font-semibold aria-pressed:text-violet aria-pressed:decoration-2">{v.what === k ? "✓ " : ""}{t}</button>
        ))}
      </div>
      {v.what && <textarea aria-label={`Your note on: ${f.title}`} placeholder="Your note (optional)" rows={2} className="field mt-1" value={v.note} maxLength={2000} onChange={(e) => onDecide({ ...v, note: e.target.value })} />}
    </li>
  );
}
