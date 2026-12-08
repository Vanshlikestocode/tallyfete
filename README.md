# Tallyfete

**[Try it live](https://tallyfete.vercel.app)**: no sign-up needed.

[![Tallyfete home page](docs/images/home.jpg)](https://tallyfete.vercel.app)

![Tallyfete in use](docs/images/in-use.jpg)

For independent examiners of small charities in England and Wales. Open the draft accounts (PDF) and get a list of what's
missing and what doesn't add up, with the page and the rule. It runs in the browser; the file isn't uploaded.

It isn't an examination, an audit or advice, and it misses things: see the accuracy page, or [evals](evals).

## Run it
```bash
npm install
npm run dev     # http://localhost:3917
npm test
```
`node evals/score.ts heldout` scores the checks. First make the invented accounts: `node evals/heldout/build.mjs`.

## How it works
- `src/engine/read.ts` turns PDF text into lines and cells; `structure.ts` finds the statements and works out the columns
  from the arithmetic; `sums.ts` adds up; `checks.ts` looks for what the rules ask for; `guess.ts` reads the year and income.
- [RULES.md](RULES.md) lists each rule's source. [ARCHITECTURE.md](ARCHITECTURE.md) and [PRD.md](PRD.md) have the rest.

Every charity here is invented. MIT licence, except `src/vendor` (React Bits, MIT + Commons Clause).
