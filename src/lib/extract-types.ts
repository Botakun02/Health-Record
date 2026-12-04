import * as z from "zod";

// One extracted lab value. Raw fields are copied exactly as printed; normalized
// fields map the value onto a standard analyte (LOINC) and unit (UCUM) so that
// results from different labs line up on one trend.
export const ExtractedResult = z.object({
  raw_name: z.string().describe("Test name exactly as printed"),
  raw_value: z.string().describe("Result exactly as printed, e.g. '5.8', '<0.5', 'Negative'"),
  raw_unit: z.string().nullable(),
  raw_range: z.string().nullable().describe("Reference range exactly as printed"),
  loinc_code: z.string().nullable().describe("Best matching LOINC code, or null if unsure"),
  analyte_name: z.string().describe("Canonical analyte name, e.g. 'Hemoglobin A1c'"),
  value: z.number().nullable().describe("Numeric value in the canonical unit; null for qualitative results"),
  unit: z.string().nullable().describe("Canonical UCUM unit the value was converted to"),
  ref_low: z.number().nullable().describe("Reference low in the canonical unit"),
  ref_high: z.number().nullable().describe("Reference high in the canonical unit"),
  flag: z.enum(["low", "high", "normal", "abnormal"]).nullable().describe("Flag printed on the report, if any"),
  observed_on: z.string().nullable().describe("Sample date for this value, YYYY-MM-DD, if it differs from the report date"),
  page: z.number().int().nullable(),
});

export const Extraction = z.object({
  is_health_report: z.boolean().describe("False if this document isn't a medical/lab report"),
  report_title: z.string().nullable(),
  lab_name: z.string().nullable(),
  collected_on: z.string().nullable().describe("Sample collection date, YYYY-MM-DD"),
  patient_name: z.string().nullable().describe("Patient name as printed, used to warn about uploading someone else's report"),
  results: z.array(ExtractedResult),
  findings: z.array(z.string()).describe("Non-numeric findings or impressions, e.g. from imaging or doctor's notes"),
  summary: z.string().describe("2-4 sentence plain-language summary of the report, no diagnosis"),
});
export type Extraction = z.infer<typeof Extraction>;
export type ExtractedResult = z.infer<typeof ExtractedResult>;

/** Fills in a flag from the reference range when the report didn't print one. */
export function computeFlag(r: Pick<ExtractedResult, "value" | "ref_low" | "ref_high" | "flag">) {
  if (r.flag) return r.flag;
  if (r.value == null) return null;
  if (r.ref_low != null && r.value < r.ref_low) return "low";
  if (r.ref_high != null && r.value > r.ref_high) return "high";
  if (r.ref_low != null || r.ref_high != null) return "normal";
  return null;
}
