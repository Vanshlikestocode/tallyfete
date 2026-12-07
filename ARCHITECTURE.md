# Architecture

Static Next.js export. No server, database, accounts, analytics or LLM.

    PDF -> pdf.js (in the browser) -> lines with positions (read.ts)
        -> sections and tables (structure.ts) -> checks (checks.ts) with rules (rules.ts) -> findings

- `src/engine` is plain TypeScript, the same code in the browser, unit tests and `evals/`.
- **Privacy.** CSP `connect-src 'self'`: the browser refuses to send the file anywhere else, and there is no API here to receive it.
  Nothing is stored; refresh and it's gone.
- **Four outcomes.** `missing` (likely missing), `sums` (doesn't add up), `unsure` (couldn't tell), `seen` (found on page N, for the
  examiner to read). Any unreadable page turns every `missing` into `unsure`.
- **Arithmetic is only reported when the table was read cleanly.** Otherwise `unsure`.
- **Evaluation.** `evals/` holds invented accounts. Held-out ones are written by someone who hasn't seen the engine, and
  scored once.
