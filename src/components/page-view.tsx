"use client";
import { animate, stagger } from "animejs";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";
import type { Mark } from "@/engine/sums";

/** One page of the accounts, with ticks on figures that agree and rings on ones that don't. */
export function PageView({ doc, page, marks }: { doc: PDFDocumentProxy; page: number; marks: Mark[] }) {
  const canvas = useRef<HTMLCanvasElement>(null), svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 595, h: 842 });
  const mine = marks.filter((m) => m.page === page);
  const uniq = [...new Map(mine.sort((a, b) => Number(b.ok) - Number(a.ok)).map((m) => [`${m.x1}|${m.y}`, m])).values()];

  useEffect(() => {
    let dead = false; let task: { cancel(): void } | undefined;
    (async () => {
      const p = await doc.getPage(page); if (dead || !canvas.current) return;
      const v = p.getViewport({ scale: 1 }), s = p.getViewport({ scale: Math.min(2, Math.max(1.6, devicePixelRatio * 1.2)) });
      setSize({ w: v.width, h: v.height });
      const c = canvas.current; c.width = s.width; c.height = s.height;
      const t = p.render({ canvas: c, viewport: s }); task = t;
      await t.promise.catch(() => {});
    })().catch(() => {});
    return () => { dead = true; task?.cancel(); };
  }, [doc, page]);

  useEffect(() => {
    if (!svg.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = [...svg.current.querySelectorAll<SVGGeometryElement>("path, ellipse")];
    if (!els.length) return;
    els.forEach((p) => { p.style.strokeDasharray = "1"; });
    const a = animate(els, { strokeDashoffset: [1, 0], duration: 240, delay: stagger(25, { start: 150 }), ease: "outQuad" });
    return () => { a.revert(); };
  }, [page, size]);

  return (
    <div className="sheet relative overflow-hidden">
      <canvas ref={canvas} className="block h-auto w-full" role="img" aria-label={`Page ${page} of the accounts`} style={{ aspectRatio: `${size.w} / ${size.h}` }} />
      <svg ref={svg} className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${size.w} ${size.h}`} aria-hidden>
        {uniq.map((m) => m.ok
          ? <path key={`${m.x1}|${m.y}`} pathLength={1} transform={`translate(${m.x1 + 1} ${m.y - 8}) scale(.62)`} d="M2 8.5c1.6.9 2.6 2 3.3 3.6C7.2 7.4 10 4 14.5 1.6" fill="none" stroke="var(--color-violet)" strokeWidth="2.2" strokeLinecap="round" />
          : <ellipse key={`${m.x1}|${m.y}`} pathLength={1} cx={(m.x0 + m.x1) / 2} cy={m.y - m.h * 0.33} rx={(m.x1 - m.x0) / 2 + 7} ry={m.h * 0.85} fill="none" stroke="var(--color-red)" strokeWidth="1.8" />)}
      </svg>
    </div>
  );
}
