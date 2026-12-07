"use client";
import { animate, stagger } from "animejs";
import { useEffect, useRef, useState } from "react";
import type { Finding } from "@/engine/checks";
import { ORDER, STATUS, type Decision } from "./checker";

const FILL = { sums: "#e2361f", missing: "none", unsure: "#fff6e0", seen: "#4a1747" };
/** Every check as a flag: run along the string to read them, press one to go to it. The list below says the same. */
export function Garland({ findings, decided, onPick }: { findings: Finding[]; decided: Record<number, Decision>; onPick: (i: number) => void }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(1100), [at, setAt] = useState<number | null>(null);
  const order = findings.map((f, i) => ({ f, i })).sort((a, b) => ORDER.indexOf(a.f.status) - ORDER.indexOf(b.f.status));
  useEffect(() => { const ro = new ResizeObserver(([e]) => setW(Math.max(280, e.contentRect.width))); ro.observe(box.current!); return () => ro.disconnect(); }, []);
  const per = Math.max(6, Math.min(order.length, Math.floor(w / 30))), n = Math.ceil(order.length / per), step = w / per, fw = step * 0.88, fh = Math.min(58, fw * 1.45), rowH = fh + 34;
  useEffect(() => {
    if (!box.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const a = animate(box.current.querySelectorAll(".pen"), { rotate: [-70, 0], opacity: [0, 1], duration: 800, delay: stagger(28), ease: "outElastic(1,.6)" });
    return () => { a.revert(); };
  }, []);
  const scrub = (e: React.PointerEvent) => { const b = box.current!.getBoundingClientRect(), k = Math.floor((e.clientY - b.top) / rowH) * per + Math.floor((e.clientX - b.left) / step); setAt(k >= 0 && k < order.length ? k : null); };
  const cur = at === null ? null : order[at];
  return (
    <div className="mt-6" aria-hidden>
      <div ref={box} className="cursor-pointer touch-pan-y" onPointerMove={scrub} onPointerDown={scrub} onPointerLeave={() => setAt(null)} onClick={() => cur && onPick(cur.i)}>
        <svg width="100%" height={n * rowH} viewBox={`0 0 ${w} ${n * rowH}`} className="block overflow-visible">
          {Array.from({ length: n }, (_, r) => <path key={r} d={`M0 ${r * rowH + 4}Q${w / 2} ${r * rowH + 40} ${w} ${r * rowH + 4}`} fill="none" stroke="#fff6e0" strokeWidth="4" />)}
          {order.map(({ f, i }, k) => {
            const r = Math.floor(k / per), u = ((k % per) + 0.5) / per, x = u * w, y = r * rowH + 4 + 72 * u * (1 - u), tilt = (Math.atan((72 * (1 - 2 * u)) / w) * 180) / Math.PI, done = !!decided[i]?.what;
            return <g key={i} transform={`translate(${x} ${y}) rotate(${tilt})`}><g className="pen" style={{ transformOrigin: "0 0" }}><g className="transition-transform duration-200" style={{ transform: at === k ? "scale(1.28)" : undefined }}>
              <path d={`M${-fw / 2} 0H${fw / 2}L0 ${fh}Z`} fill={FILL[f.status]} fillOpacity={done ? 0.35 : 1} stroke={f.status === "missing" ? "#8a3d00" : "#2b0f2e"} strokeWidth={f.status === "missing" ? 2 : 1.2} strokeDasharray={f.status === "missing" ? "4 3" : undefined} pointerEvents="all" />
              <text y={fh * 0.36} textAnchor="middle" fontSize={Math.min(17, fw * 0.5)} fontWeight="700" fill={f.status === "sums" || f.status === "seen" ? "#fff" : "#2b0f2e"}>{f.status === "sums" ? "!" : f.status === "unsure" ? "?" : f.status === "seen" ? "✓" : ""}</text>
            </g></g></g>;
          })}
        </svg>
      </div>
      <p className="min-h-7 font-semibold">{cur ? `${STATUS[cur.f.status].word}: ${cur.f.title}` : ""}</p>
    </div>
  );
}
