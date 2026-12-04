import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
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

const SYSTEM = `You read personal medical reports (lab panels, blood work, urine tests, imaging reports, prescriptions, discharge notes) and extract their contents into structured data.

Rules:
- Extract every measured result. Copy raw fields exactly as printed; never invent values that are not on the page.
- Normalize each result: pick the canonical analyte name and LOINC code, and convert the value and reference range into the conventional US unit for that analyte (for example glucose mg/dL, HbA1c %, cholesterol mg/dL, creatinine mg/dL, hemoglobin g/dL). If you can't convert reliably, keep the printed unit.
- Values printed with < or > keep that in raw_value; put the bound in value.
- Qualitative results (Positive, Negative, Trace) have value null.
- Dates are YYYY-MM-DD. If day/month order is ambiguous, prefer the order the lab's country uses.
- The summary is informational only: describe what was measured and what's flagged, don't diagnose or recommend treatment.`;

export type SourceFile = { data: Buffer; mimeType: string };

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;

/** Turns any supported file into content blocks Claude can read. */
export async function toContent(file: SourceFile): Promise<Anthropic.Beta.BetaContentBlockParam[]> {
  const { data, mimeType } = file;
  if (mimeType === "application/pdf") {
    return [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: data.toString("base64") } }];
  }
  if ((IMAGE_TYPES as readonly string[]).includes(mimeType)) {
    return [{
      type: "image",
      source: { type: "base64", media_type: mimeType as (typeof IMAGE_TYPES)[number], data: data.toString("base64") },
    }];
  }
  let text: string;
  if (mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    const mammoth = await import("mammoth");
    text = (await mammoth.extractRawText({ buffer: data })).value;
  } else if (mimeType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(data as unknown as ArrayBuffer);
    text = wb.worksheets
      .map((ws) => {
        const rows: string[] = [];
        ws.eachRow((row) => rows.push((row.values as unknown[]).slice(1).map((v) => String(v ?? "")).join("\t")));
        return `# Sheet: ${ws.name}\n${rows.join("\n")}`;
      })
      .join("\n\n");
  } else {
    text = data.toString("utf8"); // txt, csv, json, xml
  }
  return [{ type: "document", source: { type: "text", media_type: "text/plain", data: text } }];
}

export class ExtractionRefused extends Error {}

export async function extractReport(file: SourceFile): Promise<Extraction> {
  const client = new Anthropic();
  const response = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 32000,
    // Retries on another model if a safety classifier declines a medical document.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "high", format: betaZodOutputFormat(Extraction) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: [...(await toContent(file)), { type: "text", text: "Extract this report." }],
      },
    ],
  });
  if (response.stop_reason === "refusal") throw new ExtractionRefused("The model declined to read this file.");
  if (response.stop_reason === "max_tokens") throw new Error("The report was too long to read in one pass.");
  if (!response.parsed_output) throw new Error("The model's output didn't match the expected format.");
  return response.parsed_output;
}

/** Fills in a flag from the reference range when the report didn't print one. */
export function computeFlag(r: Pick<ExtractedResult, "value" | "ref_low" | "ref_high" | "flag">) {
  if (r.flag) return r.flag;
  if (r.value == null) return null;
  if (r.ref_low != null && r.value < r.ref_low) return "low";
  if (r.ref_high != null && r.value > r.ref_high) return "high";
  if (r.ref_low != null || r.ref_high != null) return "normal";
  return null;
}
