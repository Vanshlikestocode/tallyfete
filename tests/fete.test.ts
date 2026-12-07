import { expect, test } from "vitest";
import { recheck, swap } from "@/components/fete";
import hero from "@/hero.json";
import { guess } from "@/engine/guess";
import { linesOf, type Item } from "@/engine/read";

test("a swap always changes the figure", () => { for (const v of [...hero.flags.map((f) => f.v), 5, 11, 100, 777]) expect(swap(v)).not.toBe(v); });
test("untouched, the accounts add up", () => expect(recheck({}).say).toBe(""));
test("any one flag changed is caught", () => { hero.flags.forEach((f, i) => expect(recheck({ [i]: swap(f.v) }).say, f.label).not.toBe("")); });
test("answers are read off the page, or left blank", () => {
  const page = (rows: string[]) => [{ n: 1, width: 595, height: 842, readable: true, lines: linesOf(rows.map((str, k): Item => ({ str, x: 50, y: 60 + k * 16, w: str.length * 5, h: 10 })), 1) }];
  expect(guess(page(["Accounts for the nine months ended 30 September 2026", "a charitable incorporated organisation"]))).toEqual({ kind: "cio", start: "2026-01-01", end: "2026-09-30", income: null });
  expect(guess(page(["For the period from 01/07/2025 to 30/06/2026"]))).toMatchObject({ start: "2025-07-01", end: "2026-06-30" });
  expect(guess(page(["Nothing useful"]))).toEqual({ kind: "unincorporated", start: "", end: "", income: null });
});
