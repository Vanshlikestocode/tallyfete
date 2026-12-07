"use client";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";
import demo from "@/demo.json";
import { animate } from "animejs";
import { check, type Finding, type Result, type Status } from "@/engine/checks";
import { guess } from "@/engine/guess";
import { MAX_PAGES, readPdf, type Page, type PdfDoc } from "@/engine/read";
import { problems, type Answers } from "@/engine/rules";
import { bytesOf, fingerprint, openPdf } from "./open-pdf";
import { Garland } from "./garland";
import { takeFile } from "./handoff";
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

type Opened = { file: File; sha: string; doc: PDFDocumentProxy; pages: Page[]; guess: ReturnType<typeof guess> };

export function Checker() {
  const [run, setRun] = useState<Run | null>(null), [open, setOpen] = useState<Opened | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const alive = useRef(0);

  const show = (o: Opened, answers: Answers, isDemo = false) => {
    setRun({ name: o.file.name, sha: o.sha, answers, result: check(o.pages, answers), pages: o.doc.numPages, doc: o.doc, demo: isDemo });
    scrollTo({ top: 0 });
  };
  async function read(file: File, demoAnswers?: Answers) {
    const mine = ++alive.current;
    setBusy(true); setError("");
    try {
      const bytes = await bytesOf(file), sha = await fingerprint(bytes), doc = await openPdf(bytes);
      const pages = await readPdf(doc as unknown as PdfDoc);
      if (mine !== alive.current) { doc.loadingTask.destroy(); return; }
      if (pages.every((p) => !p.readable || !p.lines.length)) { doc.loadingTask.destroy(); throw new Error("Couldn't read any text in that PDF. It's probably a scan. Ask the treasurer for the version saved from Word or Excel."); }
      const o = { file, sha, doc, pages, guess: guess(pages) };
      if (demoAnswers) show(o, demoAnswers, true); else { setOpen(o); scrollTo({ top: 0 }); }
    } catch (e) { if (mine === alive.current) setError((e as Error).message || "Something went wrong reading that file."); }
    finally { if (mine === alive.current) setBusy(false); }
  }
  async function goDemo(which: keyof typeof DEMOS) {
    const mine = ++alive.current; setBusy(true); setError("");
    try {
      const r = await fetch(`/demo/${which}.pdf`); if (!r.ok) throw new Error();
      const blob = await r.blob(); if (mine !== alive.current) return;
      await read(new File([blob], which === "rp" ? "Harrowmere Open Door.pdf" : "Saddlers Yard Mentoring.pdf"), demo[which] as Answers);
    } catch { if (mine === alive.current) { setBusy(false); setError("The demo didn't load. Try again."); } }
  }
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const d = new URLSearchParams(location.search).get("demo"), f = takeFile();
    queueMicrotask(() => { if (f) void read(f); else if (d === "rp" || d === "accruals") void goDemo(d); });
  });
  // Forget the accounts on leaving, and don't let a stray drop replace the page (and any notes) with a PDF.
  const held = useRef<PDFDocumentProxy | null>(null);
  useEffect(() => { held.current = run?.doc ?? open?.doc ?? null; }, [run, open]);
  useEffect(() => {
    const stop = (e: DragEvent) => e.preventDefault(), count = alive;
    addEventListener("dragover", stop); addEventListener("drop", stop);
    return () => { removeEventListener("dragover", stop); removeEventListener("drop", stop); count.current++; held.current?.loadingTask.destroy(); };
  }, []);
  const reset = () => { (run?.doc ?? open?.doc)?.loadingTask.destroy(); setRun(null); setOpen(null); history.replaceState(null, "", "/check"); scrollTo({ top: 0 }); };

  if (run) return <Results key={run.sha} run={run} onDone={reset} />;
  if (open) return <Confirm key={open.sha} o={open} onGo={(a) => show(open, a)} onBack={reset} />;
  return <Start busy={busy} error={error} onFile={read} onDemo={goDemo} />;
}

function Problems({ list }: { list: string[] }) {
  const ref = useRef<HTMLDivElement>(null), key = list.join();
  useEffect(() => { if (key) ref.current?.focus(); }, [key]);
  return list.length ? <div ref={ref} tabIndex={-1} role="alert" className="sheet mb-6 border-l-8 border-red p-4">{list.map((x) => <p key={x}>{x}</p>)}</div> : null;
}

function Start({ busy, error, onFile, onDemo }: { busy: boolean; error: string; onFile: (f: File) => void; onDemo: (d: keyof typeof DEMOS) => void }) {
  const [over, setOver] = useState(false);
  return (
    <div className="wrap grid min-h-[82dvh] content-center pb-14 pt-24">
      <h1 className="display text-[clamp(2.8rem,7vw,5.5rem)]">Check accounts</h1>
      <div className="mt-8"><Problems list={error ? [error] : []} /></div>
      <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setOver(false); const f = e.dataTransfer.files[0]; if (f) onFile(f); }}
        className={`drop sheet relative flex min-h-80 cursor-pointer flex-col justify-end overflow-hidden p-7 has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-violet ${over ? "over" : ""} ${busy ? "busy" : ""}`}>
        <Bunting />
        <span className="display text-4xl sm:text-5xl">{busy ? "Reading…" : "Choose the accounts PDF"}</span>
        <span className="mt-2 text-lg text-muted">or drop it here. It stays on this computer.</span>
        <input type="file" accept="application/pdf,.pdf" disabled={busy} className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} />
      </label>
      <p role="status" className="sr-only">{busy ? "Reading the accounts" : ""}</p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <p className="mr-2">Or try an invented charity, with mistakes put in:</p>
        {(Object.keys(DEMOS) as (keyof typeof DEMOS)[]).map((d) => <button key={d} type="button" disabled={busy} className="btn quiet" onClick={() => onDemo(d)}>{DEMOS[d]}</button>)}
      </div>
    </div>
  );
}

function Confirm({ o, onGo, onBack }: { o: Opened; onGo: (a: Answers) => void; onBack: () => void }) {
  const g = o.guess, [bad, setBad] = useState<string[]>([]), [big, setBig] = useState((g.income ?? 0) > 250_000), head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { head.current?.focus(); }, []);
  function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget), income = String(d.get("income") ?? "").replace(/[£,\s]/g, "");
    const a: Answers = { kind: String(d.get("kind")) as Answers["kind"], start: String(d.get("start")), end: String(d.get("end")), income: income === "" ? NaN : Number(income), bigAssets: d.get("assets") === "on" };
    const p = problems(a); setBad([...p]); if (!p.length) onGo(a);
  }
  return (
    <div className="wrap max-w-3xl pb-14 pt-24">
      <h1 ref={head} tabIndex={-1} className="display text-5xl outline-none sm:text-6xl">Is this right?</h1>
      <p className="mt-3 text-lg [overflow-wrap:anywhere]">Read from {o.file.name}. These decide which rules apply.</p>
      <form onSubmit={submit} noValidate className="sheet mt-7 grid gap-6 p-6 sm:p-8">
        <Problems list={bad} />
        <label className="font-semibold">Type of charity<select name="kind" defaultValue={g.kind} className="field mt-1 font-normal"><option value="unincorporated">Trust or unincorporated association</option><option value="cio">Charitable incorporated organisation (CIO)</option><option value="company">Charitable company</option></select></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="font-semibold">First day of the year<input className="field mt-1 font-normal" type="date" name="start" defaultValue={g.start} /></label>
          <label className="font-semibold">Last day of the year<input className="field mt-1 font-normal" type="date" name="end" defaultValue={g.end} /></label>
        </div>
        <div>
          <label className="font-semibold" htmlFor="income">Gross income for the year, in pounds</label>
          <p id="income-help" className="text-[0.95rem] text-muted">Leave out loans, endowment received, and money from selling investments or assets.</p>
          <input id="income" aria-describedby="income-help" className="field fig mt-1" inputMode="decimal" name="income" autoComplete="off" defaultValue={g.income ?? ""} onChange={(e) => setBig(Number(e.target.value.replace(/[£,\s]/g, "")) > 250_000)} />
        </div>
        {big && <label className="flex items-start gap-3"><input type="checkbox" name="assets" className="mt-1 size-5 accent-violet" /><span>Gross assets are over £3.26 million (over £5 million if the year ends on or after 30 September 2026)</span></label>}
        <div className="flex flex-wrap gap-3"><button className="btn">Check the accounts</button><button type="button" className="btn quiet" onClick={onBack}>Different file</button></div>
      </form>
    </div>
  );
}

const CLOTH = ["#e2361f", "#ffb931", "#f2548a", "#4a1747", "#ff7a2e"];
/** A line of bunting across the drop zone; it flaps while a file is being read. */
function Bunting() {
  return <svg aria-hidden className="absolute inset-x-0 top-0 h-40 w-full" viewBox="0 0 1000 160" preserveAspectRatio="xMidYMin slice"><path d="M-10 6Q500 96 1010 6" fill="none" stroke="#4a1747" strokeWidth="3" />{Array.from({ length: 13 }, (_, i) => { const u = (i + 0.5) / 13, x = u * 1000, y = 6 + 180 * u * (1 - u) * 0.98, a = Math.atan((180 * (1 - 2 * u)) / 1000) * 57.3; return <g key={i} transform={`translate(${x} ${y}) rotate(${a})`}><path className="flag" style={{ animationDelay: `${i * -0.37}s` }} d="M-31 0H31L0 78Z" fill={CLOTH[i % 5]} /></g>; })}</svg>;
}

function Results({ run, onDone }: { run: Run; onDone: () => void }) {
  const { result: r } = run;
  const [page, setPage] = useState(r.findings.find((f) => f.status === "sums" && f.page)?.page ?? r.findings.find((f) => f.page)?.page ?? 1);
  const [decided, setDecided] = useState<Record<number, Decision>>({});
  const head = useRef<HTMLHeadingElement>(null), view = useRef<HTMLDivElement>(null);
  useEffect(() => { head.current?.focus(); }, []);
  const list = r.findings.map((f, i) => ({ f, i }));
  const count = (s: Status) => list.filter((x) => x.f.status === s).length;
  const nums = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!nums.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = [...nums.current.querySelectorAll<HTMLElement>("[data-n]")].map((el) => ({ el, n: Number(el.dataset.n) }));
    const c = { p: 0 }, a = animate(c, { p: 1, duration: 900, ease: "outExpo", onUpdate: () => els.forEach((x) => { x.el.textContent = String(Math.round(x.n * c.p)); }) });
    const b = animate("[data-finding]", { opacity: [0, 1], y: [22, 0], duration: 480, delay: (_: unknown, i?: number) => 300 + Math.min(i ?? 0, 6) * 55, ease: "outQuad" });
    return () => { a.revert(); b.revert(); els.forEach((x) => { x.el.textContent = String(x.n); }); };
  }, []);
  const jump = (i: number) => { const el = document.getElementById(`f${i}`); el?.closest("details")?.setAttribute("open", ""); el?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); el?.focus({ preventScroll: true }); if (r.findings[i].page && innerWidth >= 1024) setPage(r.findings[i].page!); };
  const show = (p: number) => { setPage(p); if (innerWidth < 1024) view.current?.scrollIntoView({ block: "start" }); };

  return (
    <>
      <div className="no-print wrap pb-8 pt-24">
        <h1 ref={head} tabIndex={-1} className="display text-[clamp(2.2rem,5vw,4rem)] outline-none [overflow-wrap:anywhere]">{run.name}</h1>
        <p className="mt-2 max-w-[75ch]">{run.demo && "This charity is invented. "}Checked as {r.basis === "rp" ? "receipts and payments" : r.basis === "accruals" ? `accruals, SORP ${r.profile.sorp}` : "accounts of an unknown kind"}. {r.cast > 0 && `${r.cast} ${r.cast === 1 ? "figure" : "figures"} ticked.`} Nothing here means the accounts are right: it misses things, so read them yourself.</p>
        {r.unreadable.length > 0 && <p role="alert" className="sheet mt-4 max-w-3xl border-l-4 border-slate p-4">Couldn&rsquo;t read page {r.unreadable.join(", ")}. {r.unreadable.length > 1 ? "They may be scans" : "It may be a scan"}, so anything on {r.unreadable.length > 1 ? "those pages" : "that page"} wasn&rsquo;t checked.</p>}
        {run.pages > MAX_PAGES && <p role="alert" className="sheet mt-4 max-w-3xl border-l-4 border-slate p-4">Only the first {MAX_PAGES} pages were read.</p>}
        <Garland findings={r.findings} decided={decided} onPick={jump} />
        <ul ref={nums} className="sheet mt-2 grid w-fit max-w-full grid-cols-2 px-6 py-3 sm:flex sm:flex-wrap gap-x-8 gap-y-2">{ORDER.map((s) => <li key={s}><a className={`inline-flex min-h-11 items-baseline gap-2 max-sm:flex-col max-sm:gap-0 no-underline hover:underline ${STATUS[s].tone}`} href={`#${s}`}><span data-n={count(s)} className="display text-5xl tabular-nums">{count(s)}</span>{STATUS[s].word.toLowerCase()}</a></li>)}</ul>
        <div className="mt-3 flex flex-wrap gap-3"><button className="btn" onClick={() => print()}>Print or save the worksheet</button><button className="btn quiet" onClick={onDone}>Check another</button></div>
      </div>

      <div className="no-print wrap grid items-start gap-8 lg:grid-cols-[minmax(0,6fr)_minmax(0,7fr)]">
        <div ref={view} className="scroll-mt-20 lg:sticky lg:top-3 lg:max-h-[calc(100dvh-1.5rem)] lg:overflow-auto" tabIndex={0} role="region" aria-label="The accounts">
          <div className="mb-2 flex items-center justify-between gap-2">
            <button className="btn quiet min-w-12 px-3" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}>‹</button>
            <span aria-live="polite">Page {page} of {run.pages}</span>
            <button className="btn quiet min-w-12 px-3" aria-label="Next page" disabled={page >= run.pages} onClick={() => setPage(page + 1)}>›</button>
          </div>
          <PageView doc={run.doc} page={page} marks={r.marks} />
        </div>
        <div className="grid gap-10">
          {ORDER.filter(count).map((s) => {
            const rows = list.filter((x) => x.f.status === s).map(({ f, i }) => <Row key={i} id={`f${i}`} f={f} d={decided[i]} onShow={show} onDecide={(d) => setDecided((o) => ({ ...o, [i]: d }))} />);
            return (
              <section key={s} id={s} aria-label={STATUS[s].word} className="scroll-mt-3">
                {s === "seen" ? <details><summary className={`cursor-pointer display text-4xl ${STATUS[s].tone}`}>Found ({count(s)})</summary><ul className="sheet mt-3 divide-y divide-rule">{rows}</ul></details>
                  : <><h2 className={`display text-4xl ${STATUS[s].tone}`}>{STATUS[s].word}</h2><ul className="sheet mt-3 divide-y divide-rule">{rows}</ul></>}
              </section>
            );
          })}
        </div>
      </div>
      <Worksheet run={run} decided={decided} />
    </>
  );
}

function Row({ id, f, d, onShow, onDecide }: { id: string; f: Finding; d?: Decision; onShow: (p: number) => void; onDecide: (d: Decision) => void }) {
  const v = d ?? { what: "", note: "" };
  return (
    <li id={id} data-finding tabIndex={-1} className="scroll-mt-24 rounded-[18px] p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-lg leading-snug"><span aria-hidden className={`mr-2 ${STATUS[f.status].tone}`}>{STATUS[f.status].mark}</span>{f.title}</h3>
          <p className="mt-1">{f.say}</p>
          {f.quote && <blockquote className="mt-2 border-l-2 border-rule pl-3 text-[0.95rem] text-muted [overflow-wrap:anywhere]">{f.quote}</blockquote>}
          <p className="mt-2 text-[0.95rem]"><a className="text-violet underline" href={f.rule.url} target="_blank" rel="noreferrer">{f.rule.ref}<span className="sr-only"> (opens in a new tab)</span></a></p>
        </div>
        {f.page && <button className="min-h-11 shrink-0 cursor-pointer rounded-full border-[1.5px] border-violet px-3 font-semibold text-violet hover:bg-pad" onClick={() => onShow(f.page!)}>Page {f.page}</button>}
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
