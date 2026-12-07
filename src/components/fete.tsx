"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import hero from "@/hero.json";
import { check } from "@/engine/checks";
import type { Page } from "@/engine/read";
import type { Answers } from "@/engine/rules";
import ClickSpark from "@/vendor/ClickSpark";
import Magnet from "@/vendor/Magnet";
import type { Flag, Scene } from "./fete-scene";
import { useDrop } from "./handoff";

const pounds = (n: number) => "£" + n.toLocaleString("en-GB");
/** The commonest slip: two neighbouring digits swapped. */
export function swap(v: number) {
  const s = String(v);
  for (let i = s.length - 2; i >= 0; i--) if (s[i] !== s[i + 1] && !(i === 0 && s[1] === "0")) return Number(s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2));
  return v + 10;
}
const found = [...hero.found];
const FLAGS: Flag[] = hero.flags.map((f, i) => { const gap = i === 3 ? 0 : i === 9 ? 1 : -1; return { ...f, gap: gap >= 0, back: gap >= 0 ? hero.lost[gap] : found.shift() ?? f.label }; });

/** The real checks, run on the statement with any changed figures in it. */
export function recheck(edits: Record<number, number>) {
  const pages = structuredClone(hero.pages) as Page[];
  for (const [i, v] of Object.entries(edits)) {
    const f = hero.flags[Number(i)], line = pages.find((p) => p.n === f.page)!.lines.find((l) => l.y === f.y)!, cell = line.cells.find((c) => Math.abs(c.x1 - f.x1) < 1)!;
    cell.text = v.toLocaleString("en-GB"); line.text = line.cells.map((c) => c.text).join(" ");
  }
  const r = check(pages, hero.answers as Answers), bad = r.findings.filter((f) => f.status === "sums");
  const ringed = new Set(hero.flags.flatMap((f, i) => (r.marks.some((m) => !m.ok && m.page === f.page && m.y === f.y && Math.abs(m.x1 - f.x1) < 1) ? [i] : [])));
  return { say: (bad.find((f) => f.id === "cast") ?? bad[0])?.say ?? "", ringed };
}

export function Fete() {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), scene = useRef<Scene | null>(null);
  const [edits, setEdits] = useState<Record<number, number>>({}), [over, setOver] = useState<number | null>(null), [ready, setReady] = useState(false), [stage, setStage] = useState(0), [run, setRun] = useState(-1);
  const res = useMemo(() => recheck(edits), [edits]);
  const changed = Object.keys(edits).map(Number), last = changed.at(-1);
  const toggle = useRef<(i: number) => void>(() => {});
  useEffect(() => { toggle.current = (i) => setEdits((o) => { const n = { ...o }; if (i in n) delete n[i]; else n[i] = swap(hero.flags[i].v); return n; }); }, []);
  const { over: dragging, pick } = useDrop();

  useEffect(() => {
    let dead = false;
    const c = canvas.current!, reduced = matchMedia("(prefers-reduced-motion: reduce)").matches, css = getComputedStyle(document.body);
    const fam = (v: string) => css.getPropertyValue(v).trim() || "serif", fonts = `${fam("--font-gloock")}|${fam("--font-familjen")}`;
    const start = async () => {
      const [{ createScene }] = await Promise.all([import("./fete-scene"), document.fonts.load(`40px ${fonts.split("|")[0]}`).catch(() => {}), document.fonts.load(`600 40px ${fonts.split("|")[1]}`).catch(() => {})]);
      if (dead) return;
      try { scene.current = createScene(c, FLAGS, fonts, reduced, (i, click) => { if (click && i !== null) toggle.current(i); else setOver(i); }); setReady(true); } catch { /* no WebGL: the poster and the list below still work */ }
    };
    void start();
    const tours = hero.flags.flatMap((f, i) => (f.group === 1 ? [i] : []));
    const onScroll = () => {
      if (!root.current) return;
      const b = root.current.getBoundingClientRect(), p = Math.min(1, Math.max(0, -b.top / (b.height - innerHeight)));
      scene.current?.setScroll(p); setStage(p < 0.13 ? 0 : p < 0.46 ? 1 : p < 0.72 ? 2 : 3);
      setRun(p < 0.17 ? -1 : Math.min(tours.length - 1, Math.floor(((p - 0.185) / 0.23) * (tours.length - 1) + 0.12)));
    };
    addEventListener("scroll", onScroll, { passive: true }); const id = setTimeout(onScroll, 400);
    return () => { dead = true; clearTimeout(id); removeEventListener("scroll", onScroll); scene.current?.destroy(); scene.current = null; };
  }, []);
  const shown = useRef<Record<number, number>>({});
  useEffect(() => {
    const s = scene.current; if (!s) return;
    hero.flags.forEach((f, i) => { const v = edits[i] ?? f.v; if ((shown.current[i] ?? f.v) !== v) { shown.current[i] = v; s.setValue(i, v); } });
    const bad = new Set([...res.ringed, ...Object.keys(edits).map(Number)].filter(() => res.say));
    s.setWrong(bad, new Set([...bad].map((i) => hero.flags[i].group)));
  }, [edits, res, ready]);

  const pay = hero.flags.flatMap((f, i) => (f.group === 1 ? [{ ...f, v: edits[i] ?? f.v }] : [])), upto = Math.max(0, run), atTotal = upto === pay.length - 1;
  const summed = pay.slice(0, Math.min(upto + 1, pay.length - 1)).reduce((s, f) => s + f.v, 0), out = pay.at(-1)!.v - summed;
  return (
    <div ref={root} className="fete relative h-[640svh]">
      <div className="sticky top-0 h-svh overflow-hidden bg-marigold bg-[url(/poster.webp)] bg-cover bg-center">
        <ClickSpark sparkColor={["#e2361f", "#ffffff", "#f2548a", "#4a1747"]} shape="star" sparkCount={10} sparkRadius={64} sparkSize={18} gravity={0.6} duration={700} disabled={stage !== 0}>
          <canvas ref={canvas} aria-hidden className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"} ${over !== null && stage === 0 ? "cursor-pointer" : ""}`} />
        </ClickSpark>

        {/* The sun-bleached ground keeps this readable; the panels below are solid. */}
        <section className={`stage items-end ${stage === 0 ? "on" : ""}`} inert={stage !== 0}>
          <div className="wrap grid w-full items-end gap-x-10 pb-3 lg:grid-cols-[1.5fr_1fr] lg:pb-9">
            <div data-panel className="panel rounded-b-none px-5 pt-4 max-lg:shadow-none lg:contents">
              <div className="lg:pointer-events-none">
                <h1 className="display text-[clamp(2.2rem,6.2vw,6.6rem)] leading-[0.95] max-lg:pb-2">Slip one past us.</h1>
                <p className={`mt-1 max-w-[40ch] ${res.say ? "max-lg:hidden" : ""} lg:mt-3 lg:text-xl`}>Tap a flag to swap two of its digits.<span className="max-lg:hidden"> We re-add these invented charity accounts as you do.</span></p>
              </div>
            </div>
            <div data-panel className="panel p-5 pt-2 max-lg:rounded-t-none lg:max-w-md lg:justify-self-end lg:pt-5">
              <div role="status">
              {res.say ? <>
                <p className="display text-2xl text-tomato">Caught.</p>
                <p className="mt-1">{last !== undefined && <><span className="max-lg:hidden">You changed </span>{hero.flags[last].label}<span className="max-lg:hidden"> from {pounds(hero.flags[last].v)} to</span><span className="lg:hidden"> now says</span> {pounds(edits[last])}. </>}{res.say}</p>
              </> : <p className={over === null ? "max-lg:text-muted" : ""}>{over !== null ? <><b>{hero.flags[over].label}</b>: swap {pounds(hero.flags[over].v)} for {pounds(swap(hero.flags[over].v))}?</> : "All the sums agree. For now."}</p>}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 max-sm:[&>.btn]:px-4 sm:gap-3">
                {changed.length > 0 ? <button className="btn" onClick={() => setEdits({})}>Put it right</button> : <button className="btn" onClick={() => toggle.current(6)}>Swap two digits</button>}
                <Link className="btn quiet" href="/check">Check your own</Link>
              </div>
              <details className="mt-1"><summary className="inline-flex min-h-11 cursor-pointer items-center underline">Choose a figure</summary>
                <ul className="max-h-40 overflow-auto">{hero.flags.map((f, i) => <li key={i}><button className="flex min-h-11 w-full cursor-pointer justify-between gap-4 text-left hover:underline" aria-pressed={i in edits} onClick={() => toggle.current(i)}><span>{f.label}</span><span className="fig">{pounds(edits[i] ?? f.v)}</span></button></li>)}</ul>
              </details>
            </div>
          </div>
        </section>

        <section className={`stage items-end lg:items-center ${stage === 1 ? "on" : ""}`} inert={stage !== 1}>
          <div className="wrap w-full pb-8">
            <div data-panel className="panel max-w-sm p-6">
              <h2 className="display text-4xl lg:text-5xl">Every column, added up.</h2>
              <p className="mt-4 text-muted">{pay[upto].label}</p>
              <p className="text-4xl font-semibold tabular-nums">{pounds(summed)}</p>
              <p className="min-h-7 font-semibold">{atTotal && (out ? <span className="text-tomato">The accounts say {pounds(pay[upto].v)}</span> : "✓ The accounts agree")}</p>
              <p className="mt-3">Then across the funds, back to last year, and between the statements.</p>
            </div>
          </div>
        </section>

        <section className={`stage items-end ${stage === 2 ? "on" : ""}`} inert={stage !== 2}>
          <div className="wrap w-full pb-8 lg:pb-10">
            <div data-panel className="panel grid max-w-4xl gap-x-8 p-6 lg:grid-cols-2">
              <h2 className="display text-4xl lg:text-5xl">And it spots the gaps.</h2>
              <p className="mt-3 lg:mt-1">Two flags are missing from the demo&rsquo;s reports: {hero.lost[0].toLowerCase()}, and the {hero.lost[1]}. Each gap comes with the rule that asks for it.</p>
            </div>
          </div>
        </section>

        <section className={`stage items-center ${stage === 3 ? "on" : ""}`} inert={stage !== 3}>
          <div className="wrap w-full text-center">
            <div className="mx-auto max-w-3xl text-white [text-shadow:0_2px_24px_rgb(43_15_46/.9)]">
              <h2 className="display text-[clamp(2.8rem,7vw,6rem)] leading-[0.95]">You decide. You sign.</h2>
            </div>
            <div data-panel className="panel mx-auto mt-8 max-w-xl p-6 text-left">
              <p className="text-lg">Get a list of what to fix, as a worksheet for your file. Your PDF never leaves your computer.</p>
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <Magnet padding={50} magnetStrength={5}><label className="btn cursor-pointer has-[:focus-visible]:outline-3">Choose the accounts PDF<input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} /></label></Magnet>
                <Link className="inline-flex min-h-11 items-center underline" href="/check?demo=rp">See the demo&rsquo;s fix list</Link>
              </div>
              <p className="mt-3 text-muted">£15 a report is the planned price. Payment isn&rsquo;t built, so it&rsquo;s free for now.</p>
            </div>
          </div>
        </section>
        {dragging && <div className="display absolute inset-4 z-20 grid place-items-center rounded-3xl border-4 border-dashed border-white bg-violet/90 text-5xl text-white">Drop it here</div>}
      </div>
    </div>
  );
}
