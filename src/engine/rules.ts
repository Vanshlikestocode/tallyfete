// Which rules apply, from four answers. Sources and quotes: RULES.md.

export type Answers = { kind: "unincorporated" | "cio" | "company"; start: string; end: string; income: number; bigAssets?: boolean };
export type Rule = { ref: string; url: string };

export const SRC = {
  thresholds: "https://www.gov.uk/government/publications/charity-accounts/threshold-changes-at-a-glance",
  tar: "https://www.gov.uk/guidance/prepare-a-charity-trustees-annual-report",
  cc32: "https://www.gov.uk/government/publications/independent-examination-of-charity-accounts-examiners-cc32",
  bench: "https://www.gov.uk/government/publications/a-benchmark-for-the-external-scrutiny-of-charity-accounts/a-benchmark-for-the-external-scrutiny-of-charity-accounts",
  cc16: "https://www.gov.uk/government/publications/receipts-and-payments-accounts-cc16-charity-accounting-template",
  sorp: "https://charitysorp.org/download-a-full-sorp",
  companies: "https://www.gov.uk/government/publications/charity-accounts/charity-accounts-rules-for-charitable-companies",
} as const;

export type Profile = {
  sorp: 2019 | 2026; needsExam: number; rpMax: number; qualifiedAbove: number;
  mustAccrue: boolean; auditLikely: boolean; qualified: boolean; examRequired: boolean; tier1: boolean;
};

export function problems(a: Answers): string[] {
  const out: string[] = [], s = Date.parse(a.start), e = Date.parse(a.end);
  if (!Number.isFinite(s) || !Number.isFinite(e)) return ["Give both the first and last day of the financial year."];
  const days = (e - s) / 864e5 + 1;
  if (days < 28) out.push("The year end must come after the year start.");
  else if (days > 24 * 31) out.push("That period is longer than two years. Check the dates.");
  if (a.start < "2019-01-01") out.push("Years starting before 1 January 2019 used rules this doesn't cover.");
  if (!Number.isFinite(a.income) || a.income < 0) out.push("Give the gross income as a number, such as 84200.");
  return out;
}

export function profile(a: Answers): Profile {
  const now = a.end >= "2026-09-30";
  const needsExam = now ? 40_000 : 25_000, mid = now ? 500_000 : 250_000, top = now ? 1_500_000 : 1_000_000;
  return {
    sorp: a.start >= "2026-01-01" ? 2026 : 2019,
    needsExam, rpMax: mid, qualifiedAbove: mid,
    mustAccrue: a.kind === "company" || a.income > mid,
    auditLikely: a.income > top || (a.income > mid && !!a.bigAssets),
    qualified: a.income > mid,
    examRequired: a.income > needsExam,
    tier1: a.income <= 500_000,
  };
}
