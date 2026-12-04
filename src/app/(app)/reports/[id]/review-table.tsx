"use client";

import { useState, useTransition } from "react";
import type { ExtractedResult } from "@/lib/extract-types";
import { confirmResults } from "./actions";

const EMPTY: ExtractedResult = {
  raw_name: "", raw_value: "", raw_unit: null, raw_range: null, loinc_code: null, analyte_name: "",
  value: null, unit: null, ref_low: null, ref_high: null, flag: null, observed_on: null, page: null,
};

type TextKey = "raw_name" | "raw_value" | "unit" | "analyte_name";
type NumKey = "value" | "ref_low" | "ref_high";

export function ReviewTable({ id, initial }: { id: string; initial: ExtractedResult[] }) {
  const [rows, setRows] = useState(initial.length ? initial : [EMPTY]);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const set = (i: number, patch: Partial<ExtractedResult>) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const text = (i: number, k: TextKey) => (
    <input className="input py-1" value={rows[i][k] ?? ""} onChange={(e) => set(i, { [k]: e.target.value })} />
  );
  const num = (i: number, k: NumKey) => (
    <input
      className="input w-20 py-1"
      inputMode="decimal"
      value={rows[i][k] ?? ""}
      onChange={(e) => {
        const v = e.target.value.trim();
        set(i, { [k]: v === "" || Number.isNaN(Number(v)) ? null : Number(v) });
      }}
    />
  );

  return (
    <div className="space-y-3">
      <p className="text-sm text-zinc-500">
        Check each value against the original. Edit anything that was misread, then confirm to add them to your trends.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-zinc-500">
            <tr>
              <th className="py-1">As printed</th><th>Result</th><th>Test (standard name)</th>
              <th>Value</th><th>Unit</th><th>Low</th><th>High</th><th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-zinc-200 align-top dark:border-zinc-800">
                <td className="py-1 pr-2">{text(i, "raw_name")}</td>
                <td className="pr-2">{text(i, "raw_value")}</td>
                <td className="pr-2">{text(i, "analyte_name")}</td>
                <td className="pr-2">{num(i, "value")}</td>
                <td className="pr-2">{text(i, "unit")}</td>
                <td className="pr-2">{num(i, "ref_low")}</td>
                <td className="pr-2">{num(i, "ref_high")}</td>
                <td>
                  <button className="text-zinc-400 hover:text-red-600" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-3">
        <button className="btn" onClick={() => setRows((rs) => [...rs, EMPTY])}>Add row</button>
        <button
          className="btn-primary"
          disabled={pending}
          onClick={() => start(async () => setError((await confirmResults(id, rows)).error))}
        >
          Confirm {rows.length} value{rows.length === 1 ? "" : "s"}
        </button>
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
    </div>
  );
}
