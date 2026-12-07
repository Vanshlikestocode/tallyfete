"use client";
import { useState } from "react";
import results from "@/results.json";

const GROUPS: [string, Record<string, string>][] = [
  ["The sums", { cast: "Column totals", crosscast: "Fund columns", net: "Surplus or deficit", roll: "Opening to closing", bfwd: "Opening against last year", agree: "Statement against statement", bs: "Balance sheet", notes: "Notes against statements", narrative: "Report against accounts", comparatives: "Last year's column" }],
  ["The documents", { accounts: "Income and spending", position: "Assets and liabilities", tar: "Trustees' report", ier: "Examiner's report", basis: "Basis of accounts", funds: "Types of fund" }],
  ["Trustees' report", { "tar-number": "Charity number", "tar-address": "Address", "tar-trustees": "Trustees' names", "tar-govdoc": "Governing document", "tar-appoint": "Appointing trustees", "tar-purposes": "Purposes", "tar-benefit": "Public benefit", "tar-achieve": "Achievements", "tar-reserves": "Reserves", "tar-review": "Financial review", "tar-plans": "Plans", "tar-volunteers": "Volunteers", deficit: "Fund in deficit" }],
  ["Signatures and dates", { "sign-tar": "Report signed", "sign-accounts": "Accounts signed", "dates-order": "Order of signing", year: "Year end throughout", placeholder: "Template wording" }],
  ["Examiner's report", { "ier-145": "Section 145", "ier-directions": "Directions", "ier-records": "Records", "ier-accord": "Accounts agree with records", "ier-understanding": "Proper understanding", "ier-identity": "Name, address, date", "ier-qualified": "Listed body", "ier-form": "Form and content", "ier-company": "Company audit", "ier-opinion": "Sounds like an audit", "ier-oldact": "Out-of-date law" }],
  ["Notes", { "n-sorp": "The right SORP", "n-pbe": "Public benefit entity", "n-going": "Going concern", "n-trusteepay": "Trustees' pay", "n-trusteeexp": "Trustees' expenses", "n-fee": "Examiner's fee", "n-staff": "Staff number", "n-60k": "Pay over £60,000", "n-related": "Related parties", "n-funds": "Movement in funds", "n-company-bs": "Audit exemption", "n-ie": "Income and expenditure", "n-cio": "Guarantees" }],
];
const LOOK = { caught: { word: "Caught", fill: "#4a1747", stroke: "#4a1747" }, hinted: { word: "Hinted", fill: "#ffb931", stroke: "#8a3d00" }, missed: { word: "Missed", fill: "#fff", stroke: "#b8230f" } };
type Per = { planted: number; caught: number; hinted: number; missed: number; clean: number; alarms: number };

export const Flag = ({ got }: { got: keyof typeof LOOK }) => <svg width="22" height="28" viewBox="-11 -2 22 28" aria-hidden><path d="M-9 0H9L0 23Z" fill={LOOK[got].fill} stroke={LOOK[got].stroke} strokeWidth="2" strokeDasharray={got === "missed" ? "3 2.5" : undefined} strokeLinejoin="round" /></svg>;

/** One flag for every planted mistake. Press one to read what it was. */
export function Scores() {
  const [at, setAt] = useState<number | null>(null);
  const docs = results.docs.map((d, i) => ({ ...d, got: d.got as keyof typeof LOOK, i })), per = results.per as Record<string, Per>, cur = at === null ? null : docs[at];
  return (
    <>
      <p className="sheet sticky top-2 z-10 min-h-16 p-4" role="status">{cur ? <><b>{LOOK[cur.got].word}</b>, {cur.charity} (invented): {cur.where}</> : "Each flag is one planted mistake. Press one to see what it was."}</p>
      <div className="mt-8 grid gap-x-14 gap-y-12 lg:grid-cols-2">
        {GROUPS.map(([g, ids]) => (
          <section key={g}>
            <h3 className="display text-3xl">{g}</h3>
            <table className="mt-3 w-full text-left">
              <thead className="text-[0.85rem] text-muted"><tr><th scope="col" className="font-normal">Check</th><th scope="col" className="font-normal">Planted mistakes</th><th scope="col" className="pl-2 text-right font-normal">False alarms</th></tr></thead>
              <tbody>{Object.entries(ids).filter(([id]) => per[id]).map(([id, name]) => (
                <tr key={id} className="border-t border-edge/40">
                  <th scope="row" className="py-1 pr-3 font-normal leading-tight">{name}</th>
                  <td>{per[id].planted ? <div className="flex flex-wrap">{docs.filter((d) => d.id === id).map((d) => <button key={d.i} className="grid min-h-9 min-w-7 cursor-pointer place-items-center rounded transition-transform hover:scale-125 aria-pressed:bg-white" aria-pressed={at === d.i} aria-label={`${LOOK[d.got].word}: ${name}, ${d.charity}`} onClick={() => setAt(d.i)} onPointerEnter={(e) => e.pointerType === "mouse" && setAt(d.i)}><Flag got={d.got} /></button>)}</div> : <span className="text-muted">Not tested</span>}</td>
                  <td className={`pl-2 text-right tabular-nums ${per[id].alarms ? "font-semibold text-red" : ""}`}>{per[id].clean ? `${per[id].alarms} of ${per[id].clean}` : ""}</td>
                </tr>))}</tbody>
            </table>
          </section>
        ))}
      </div>
    </>
  );
}
