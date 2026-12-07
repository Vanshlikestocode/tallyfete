"use client";
import { animate, stagger } from "animejs";
import { useEffect, useRef } from "react";
import hero from "@/hero.json";

const f = (v: number | null) => (v === null ? "" : v === 0 ? "-" : v < 0 ? `(${Math.abs(v).toLocaleString("en-GB")})` : v.toLocaleString("en-GB"));
export const TICK = "M2 8.5c1.6.9 2.6 2 3.3 3.6C7.2 7.4 10 4 14.5 1.6";

/** The demo charity's statement, with the marks the real checks made on it. */
export function HeroSheet() {
  const ref = useRef<HTMLTableElement>(null);
  useEffect(() => {
    if (!ref.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const paths = [...ref.current.querySelectorAll<SVGPathElement>("path")];
    paths.forEach((p) => { p.style.strokeDasharray = "1"; p.style.strokeDashoffset = "1"; });
    const a = animate(paths, { strokeDashoffset: [1, 0], duration: 260, delay: stagger(45, { start: 350 }), ease: "outQuad" });
    const rings = animate(ref.current.querySelectorAll("ellipse"), { opacity: [0, 1], duration: 300, delay: 1900, ease: "outQuad" });
    return () => { a.revert(); rings.revert(); };
  }, []);
  const td = "fig relative border-l border-rule py-[5px] pl-2 pr-6 text-right whitespace-nowrap";
  return (
    <figure className="sheet overflow-hidden">
      <table ref={ref} className="w-full border-collapse text-[0.8rem] leading-tight">
        <caption className="px-4 pb-3 pt-4 text-left text-base font-semibold">Harrowmere Open Door <span className="font-normal text-muted">(an invented charity)<br />Receipts and payments, year ended 31 March 2026</span></caption>
        <thead><tr className="border-y border-rule bg-pad text-right"><th scope="col" className="px-4 py-2 text-left font-medium"><span className="sr-only">Line</span></th><th scope="col" className="hidden px-2 pr-6 font-medium sm:table-cell">Unrestricted £</th><th scope="col" className="hidden px-2 pr-6 font-medium sm:table-cell">Restricted £</th><th scope="col" className="px-2 pr-6 font-medium">2026 £</th><th scope="col" className="px-2 pr-6 font-medium">2025 £</th></tr></thead>
        <tbody>
          {hero.rows.map((r, i) => (
            <tr key={i} className={`border-b border-rule/70 ${/total|net|carried/i.test(r.label) ? "font-semibold" : ""}`}>
              <th scope="row" className="px-4 py-[5px] text-left font-[inherit]">{r.label}</th>
              {r.v.map((v, c) => (
                <td key={c} className={`${td} ${c < 2 ? "hidden sm:table-cell" : ""}`}>
                  {f(v)}
                  {r.m[c] === "ok" && <svg className="absolute right-1 top-1/2 -translate-y-1/2" width="15" height="13" viewBox="0 0 16 14" role="img" aria-label="agrees"><path pathLength={1} d={TICK} fill="none" stroke="var(--color-violet)" strokeWidth="1.8" strokeLinecap="round" /></svg>}
                  {r.m[c] === "bad" && <svg className="absolute inset-0 h-full w-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 100 30" role="img" aria-label="doesn't add up"><ellipse cx="56" cy="15" rx="42" ry="17" fill="none" stroke="var(--color-red)" strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption className="border-l-4 border-red px-4 py-3 text-[0.95rem]">{hero.problem}</figcaption>
    </figure>
  );
}
