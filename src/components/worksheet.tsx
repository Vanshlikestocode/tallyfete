import { NAME } from "@/site";
import { ORDER, STATUS, type Decision, type Run } from "./checker";

const KIND = { unincorporated: "Trust or unincorporated association", cio: "CIO", company: "Charitable company" };

/** Printed, not shown: the examiner's working paper. */
export function Worksheet({ run, decided }: { run: Run; decided: Record<number, Decision> }) {
  const rows = run.result.findings.map((f, i) => ({ f, d: decided[i] })).sort((a, b) => ORDER.indexOf(a.f.status) - ORDER.indexOf(b.f.status));
  const a = run.answers;
  return (
    <div className="print-only" aria-hidden>
      <h1 className="text-2xl">Accounts check: working paper</h1>
      {run.demo && <p><b>An invented charity, for demonstration.</b></p>}
      <table className="mt-3 text-left"><tbody>
        {[["File", run.name], ["File fingerprint (SHA-256)", run.sha], ["Type", KIND[a.kind]], ["Financial year", `${a.start} to ${a.end}`], ["Gross income entered", `£${a.income.toLocaleString("en-GB")}`], ["Rules used", run.result.basis === "accruals" ? `Accruals, SORP ${run.result.profile.sorp}` : run.result.basis === "rp" ? "Receipts and payments" : "Couldn't tell the basis"], ["Pages not read", run.result.unreadable.join(", ") || "None"], ["Checked with", `${NAME}, ${new Date().toLocaleDateString("en-GB")}`]].map(([k, v]) => <tr key={k}><th className="pr-4 align-top font-semibold">{k}</th><td className="[overflow-wrap:anywhere]">{v}</td></tr>)}
      </tbody></table>
      <p className="mt-3">An automatic check for likely omissions and arithmetic. It isn&rsquo;t an examination or an opinion, and it misses things. The examiner&rsquo;s decisions are in the last column; a blank means none was recorded.</p>
      <table className="mt-4 w-full border-collapse text-left text-[9pt] leading-snug">
        <thead><tr className="border-b border-ink">{["Point", "Page", "Rule", "Examiner's decision"].map((h) => <th key={h} className="py-1 pr-3">{h}</th>)}</tr></thead>
        <tbody>{rows.map(({ f, d }, i) => (
          <tr key={i} className="keep border-b border-rule align-top">
            <td className="w-[46%] py-1.5 pr-3"><b>{STATUS[f.status].word}: {f.title}.</b> {f.say}</td><td className="pr-3 pt-1.5">{f.page ?? ""}</td><td className="w-[20%] pr-3 pt-1.5">{f.rule.ref}</td>
            <td className="w-[26%] pt-1.5 [overflow-wrap:anywhere]">{d?.what === "fix" ? "Needs fixing. " : d?.what === "ok" ? "Not a problem. " : ""}{d?.note}</td>
          </tr>))}</tbody>
      </table>
      <p className="keep mt-8">Examiner: ____________________________ &nbsp; Date: ______________</p>
    </div>
  );
}
