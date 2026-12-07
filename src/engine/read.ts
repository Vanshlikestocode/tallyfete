// Turns PDF text items into lines of cells. Positions are in page units from the top left.

export type Item = { str: string; x: number; y: number; w: number; h: number };
export type Cell = { text: string; x0: number; x1: number };
export type Line = { page: number; y: number; h: number; x0: number; x1: number; text: string; cells: Cell[] };
export type Page = { n: number; width: number; height: number; lines: Line[]; readable: boolean };

export function tidy(s: string) {
  return s.normalize("NFKC").replace(/[‘’ʼ`´]/g, "'").replace(/[“”]/g, '"').replace(/[‐‑‒–—−]/g, "-").replace(/[ \t\s]+/g, " ");
}

const joinsNumber = (a: string, b: string) => /^[£(\-]+$/.test(a) && /^[\d(£]/.test(b) || /^[(£]*[\d,.]+$/.test(a) && b === ")";

export function linesOf(items: Item[], page: number): Line[] {
  const sorted = items.filter((i) => i.str.trim()).sort((a, b) => a.y - b.y || a.x - b.x);
  const rows: Item[][] = [];
  for (const it of sorted) {
    const row = rows.slice(-3).find((r) => Math.abs(r[0].y - it.y) < 0.4 * Math.max(6, Math.min(r[0].h, it.h)));
    if (row) row.push(it); else rows.push([it]);
  }
  return rows.map((row) => {
    row.sort((a, b) => a.x - b.x);
    const cells: Cell[] = [];
    for (const it of row) {
      const text = tidy(it.str), last = cells.at(-1), gap = last ? it.x - last.x1 : 0;
      // Dot leaders are layout, not text.
      if (/^[.\s_…]{3,}$/.test(text)) continue;
      const near = last && (gap < 0.9 * it.h || joinsNumber(last.text.trim(), text.trim()) && gap < 6 * it.h);
      // Two complete amounts side by side are two columns however narrow the gap.
      const twoAmounts = last && gap > 0.15 * it.h && isAmount(last.text) && isAmount(text);
      if (near && !twoAmounts) {
        const space = gap > 0.12 * it.h && !/\s$/.test(last.text) && !/^\s/.test(text) && !joinsNumber(last.text.trim(), text.trim()) ? " " : "";
        last.text += space + text; last.x1 = Math.max(last.x1, it.x + it.w);
      } else cells.push({ text, x0: it.x, x1: it.x + it.w });
    }
    const clean = cells.flatMap(splitAmounts).map((c) => ({ ...c, text: c.text.trim() })).filter((c) => c.text);
    return { page, y: row[0].y, h: row.reduce((m, i) => Math.max(m, i.h), 0), x0: clean[0]?.x0 ?? 0, x1: clean.at(-1)?.x1 ?? 0, text: clean.map((c) => c.text).join(" ").trim(), cells: clean };
  }).filter((l) => l.text);
}

/** Some writers emit a whole table row as one string; split it on runs of amounts at the end. */
function splitAmounts(c: Cell): Cell[] {
  const parts = c.text.trim().split(/\s+/);
  let k = parts.length;
  while (k > 0 && isAmount(parts[k - 1])) k--;
  const tail = parts.slice(k);
  if (tail.length < 2 || !tail.some((t) => /\d,\d{3}|\.\d\d\)?$/.test(t))) return [c];
  const per = (c.x1 - c.x0) / Math.max(1, c.text.trim().length);
  const out: Cell[] = []; let at = 0; const s = c.text.trim();
  const push = (t: string) => { const i = s.indexOf(t, at); out.push({ text: t, x0: c.x0 + i * per, x1: c.x0 + (i + t.length) * per }); at = i + t.length; };
  if (k) push(s.slice(0, s.length - tail.join(" ").length).trim() || parts[0]);
  tail.forEach(push);
  return out;
}

export function isAmount(s: string) { return amount(s) !== null; }

/** "£1,234", "(1,234)", "-", "nil" as a number; null when it isn't an amount. */
export function amount(raw: string): number | null {
  const s = raw.trim().replace(/\s/g, "");
  if (/^(£?-|nil|£?nil)$/i.test(s)) return 0;
  const m = /^([(-]?)(?:£)?([(-]?)(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,2})?\)?$/.exec(s);
  if (!m) return null;
  const v = Number(m[3].replace(/,/g, "") + (m[4] ?? ""));
  return m[1] || m[2] ? -v : v;
}

/** A page with almost no text, or text that decodes to rubbish, can't be checked. */
export function isReadable(lines: Line[]) {
  const t = lines.map((l) => l.text).join(" ");
  if (t.length < 25) return false;
  const short = t.length < 160;
  return (t.match(/[A-Za-z0-9£,.()' -]/g)?.length ?? 0) / t.length > 0.85 && (short || /\b(the|of|and|to|for|total|charity)\b/i.test(t));
}

type PdfPage = {
  getViewport(o: { scale: number }): { width: number; height: number; transform: number[] };
  getTextContent(): Promise<{ items: unknown[] }>;
  getOperatorList(): Promise<{ fnArray: number[] }>;
};
export type PdfDoc = { numPages: number; getPage(n: number): Promise<PdfPage> };
export const MAX_PAGES = 120;

export async function readPdf(doc: PdfDoc): Promise<Page[]> {
  const pages: Page[] = [];
  for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
    const p = await doc.getPage(n), v = p.getViewport({ scale: 1 }), t = v.transform;
    const items: Item[] = [];
    for (const raw of (await p.getTextContent()).items as { str?: string; transform: number[]; width: number; height: number }[]) {
      if (!raw.str) continue;
      const m = raw.transform;
      const a = t[0] * m[0] + t[2] * m[1], b = t[1] * m[0] + t[3] * m[1];
      if (Math.abs(b) > Math.abs(a)) continue; // sideways text, such as a watermark
      const h = Math.hypot(m[2], m[3]) || raw.height || 10;
      items.push({ str: raw.str, x: t[0] * m[4] + t[2] * m[5] + t[4], y: t[1] * m[4] + t[3] * m[5] + t[5], w: raw.width, h });
    }
    const lines = linesOf(items, n);
    let readable = isReadable(lines);
    // Almost no text: a blank page is fine, but a picture or a page of outlines isn't. (83 to 90 are pdf.js's image operations.)
    if (!readable && lines.map((l) => l.text).join(" ").length < 25) { const ops = (await p.getOperatorList()).fnArray; readable = ops.length < 150 && !ops.some((o) => o >= 83 && o <= 90); }
    pages.push({ n, width: v.width, height: v.height, lines, readable });
  }
  for (let n = MAX_PAGES + 1; n <= Math.min(doc.numPages, 1000); n++) pages.push({ n, width: 595, height: 842, lines: [], readable: false });
  return pages;
}
