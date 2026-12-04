import type { Extraction, ExtractedResult } from "../extract-types";
import { convert, findAnalyte } from "./analytes";

// Turns plain report text (from a PDF's text layer or OCR) into results.
// Lab reports put each test on one line: name, value, sometimes a flag, unit, reference range.

const NUM = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?`;
const QUALITATIVE = /^(negative|positive|nil|absent|present|trace|reactive|non[- ]?reactive|normal|abnormal|not detected|detected)\b/i;
const RANGE = new RegExp(String.raw`(${NUM})\s*(?:-|–|—|to)\s*(${NUM})`);
const UPPER = new RegExp(String.raw`(?:<|≤|<=|up\s*to|upto|below|less than)\s*(${NUM})`, "i");
const LOWER = new RegExp(String.raw`(?:>|≥|>=|above|more than)\s*(${NUM})`, "i");
const UNIT = /^(?:%|[a-zµμ³⁶\^\*\/\.0-9]*[a-zµμ%][a-zµμ³⁶\^\*\/\.0-9 ]*?(?:\/[a-z0-9\.²]+)?)$/i;
const SKIP = /\b(date|age|sex|gender|phone|mobile|page|ref(?:erred)?\s*by|dr\.|doctor|patient|sample|specimen|reg(?:istration)?|id|barcode|report(?:ed)?|collected|received|address|email|time|method|note|interpretation|comment)\b/i;

const toNum = (s: string) => Number(s.replace(/,/g, ""));

type Parsed = Pick<ExtractedResult, "raw_name" | "raw_value" | "raw_unit" | "raw_range" | "flag"> & {
  value: number | null;
  low: number | null;
  high: number | null;
};

/** Parses one line, or returns null if it doesn't look like a test result. */
export function parseLine(line: string): Parsed | null {
  const clean = line.replace(/[|_]+/g, " ").replace(/\s+/g, " ").trim();
  if (clean.length < 4 || clean.length > 160) return null;

  // Name = text up to the first value. It must contain letters; digits inside it (Vitamin B12, T3) are fine.
  const m = clean.match(new RegExp(String.raw`^([A-Za-z][A-Za-z0-9 ()\-,./%'&]*?[A-Za-z)])\s*[:\-]?\s+([<>≤≥]?\s*(?:${NUM})|negative|positive|nil|absent|present|trace|reactive|non[- ]?reactive|not detected|detected)(.*)$`, "i"));
  if (!m) return null;
  const [, name, rawValueIn, rest0] = m;
  if (SKIP.test(name) && !findAnalyte(name)) return null;

  const rawValue = rawValueIn.replace(/\s+/g, "");
  let rest = rest0.trim();
  let flag: Parsed["flag"] = null;
  const flagM = rest.match(/^(\*+|H|L|High|Low|HH|LL|\(H\)|\(L\)|↑|↓)(?=\s|$)/i);
  if (flagM) {
    const f = flagM[1].toLowerCase().replace(/[()]/g, "");
    flag = f.startsWith("h") || f === "↑" ? "high" : f.startsWith("l") || f === "↓" ? "low" : "abnormal";
    rest = rest.slice(flagM[0].length).trim();
  }

  // Range can come before or after the unit; find it anywhere in the rest.
  let low: number | null = null;
  let high: number | null = null;
  let rawRange: string | null = null;
  const r = rest.match(RANGE);
  const up = rest.match(UPPER);
  const lo = rest.match(LOWER);
  if (r) { low = toNum(r[1]); high = toNum(r[2]); rawRange = r[0]; }
  else if (up) { high = toNum(up[1]); rawRange = up[0]; }
  else if (lo) { low = toNum(lo[1]); rawRange = lo[0]; }

  const unitPart = (rawRange ? rest.replace(rawRange, " ") : rest).trim().split(/\s{1,}/).filter(Boolean);
  const unitTok = unitPart.find((t) => UNIT.test(t) && !/^(h|l|high|low|normal)$/i.test(t)) ?? null;

  const qualitative = QUALITATIVE.test(rawValue);
  const value = qualitative ? null : toNum(rawValue.replace(/^[<>≤≥]/, ""));
  // A bare number with no unit and no range is too often a page number, year or ID.
  if (!qualitative && !unitTok && !rawRange && !findAnalyte(name)) return null;

  return { raw_name: name.trim(), raw_value: rawValue, raw_unit: unitTok, raw_range: rawRange, flag, value, low, high };
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

/** Finds the sample date. Numeric dates are read day-first (dd/mm/yyyy), as most labs outside the US print them. */
export function findDate(text: string): string | null {
  const iso = (y: number, mo: number, d: number) =>
    mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null;
  const year = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y));
  const lines = text.split("\n");
  const preferred = lines.filter((l) => /collect|sample|drawn|specimen/i.test(l));
  for (const l of [...preferred, ...lines]) {
    let m = l.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
    if (m) { const d = iso(+m[1], +m[2], +m[3]); if (d) return d; }
    m = l.match(/\b(\d{1,2})[\/\.\-](\d{1,2})[\/\.\-](\d{2,4})\b/);
    if (m) { const d = iso(year(m[3]), +m[2], +m[1]); if (d) return d; }
    m = l.match(/\b(\d{1,2})[\s\-\/]*([A-Za-z]{3})[a-z]*[\s\-\/,]*(\d{2,4})\b/);
    if (m && MONTHS[m[2].toLowerCase()]) { const d = iso(year(m[3]), MONTHS[m[2].toLowerCase()], +m[1]); if (d) return d; }
  }
  return null;
}

function findPatient(text: string) {
  const m = text.match(/(?:patient(?:'s)?\s*name|name)\s*[:\-]\s*(?:mr\.?|mrs\.?|ms\.?|miss|master|baby)?\s*([A-Za-z][A-Za-z .]{1,60}?)(?:\s{2,}|\s+(?:age|sex|gender)\b|$)/im);
  return m ? m[1].trim() : null;
}

export function parseReport(pages: string[]): Extraction {
  const results: ExtractedResult[] = [];
  const seen = new Set<string>();
  pages.forEach((text, i) => {
    for (const line of text.split("\n")) {
      const p = parseLine(line);
      if (!p) continue;
      const a = findAnalyte(p.raw_name);
      // Unknown names are kept only if they look clearly like a result (unit + range), to limit noise.
      if (!a && !(p.raw_unit && p.raw_range)) continue;
      const key = `${a?.loinc ?? p.raw_name.toLowerCase()}|${p.raw_value}`;
      if (seen.has(key)) continue;
      seen.add(key);

      let value = p.value;
      let unit = p.raw_unit;
      let low = p.low;
      let high = p.high;
      if (a && value != null) {
        const cv = convert(a, value, p.raw_unit);
        if (cv != null) {
          value = round(cv);
          low = low == null ? null : round(convert(a, low, p.raw_unit)!);
          high = high == null ? null : round(convert(a, high, p.raw_unit)!);
          unit = a.unit;
        }
      }
      const { low: _l, high: _h, ...raw } = p;
      void _l; void _h;
      results.push({
        ...raw,
        loinc_code: a?.loinc ?? null,
        analyte_name: a?.name ?? p.raw_name,
        value,
        unit,
        ref_low: low,
        ref_high: high,
        observed_on: null,
        page: i + 1,
      });
    }
  });

  const all = pages.join("\n");
  const flagged = results.filter((r) => {
    const f = r.flag ?? (r.value != null && ((r.ref_high != null && r.value > r.ref_high) || (r.ref_low != null && r.value < r.ref_low)) ? "x" : null);
    return f && f !== "normal";
  });
  const summary = results.length
    ? `Found ${results.length} result${results.length === 1 ? "" : "s"}` +
      (flagged.length ? `; ${flagged.length} outside the reference range: ${flagged.map((r) => r.analyte_name).join(", ")}.` : ", all within their reference ranges where one was printed.")
    : "No test results could be read automatically. Add them on the review screen.";

  return {
    is_health_report: results.length > 0,
    report_title: null,
    lab_name: null,
    collected_on: findDate(all),
    patient_name: findPatient(all),
    results,
    findings: [],
    summary,
  };
}

function round(n: number) {
  return Number(n.toPrecision(4));
}
