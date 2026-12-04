import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { Extraction } from "./extract-types";
import { IMAGE_TYPES, officeText, type SourceFile } from "./file-text";

const SYSTEM = `You read personal medical reports (lab panels, blood work, urine tests, imaging reports, prescriptions, discharge notes) and extract their contents into structured data.

Rules:
- Extract every measured result. Copy raw fields exactly as printed; never invent values that are not on the page.
- Normalize each result: pick the canonical analyte name and LOINC code, and convert the value and reference range into the conventional US unit for that analyte (for example glucose mg/dL, HbA1c %, cholesterol mg/dL, creatinine mg/dL, hemoglobin g/dL). If you can't convert reliably, keep the printed unit.
- Values printed with < or > keep that in raw_value; put the bound in value.
- Qualitative results (Positive, Negative, Trace) have value null.
- Dates are YYYY-MM-DD. If day/month order is ambiguous, prefer the order the lab's country uses.
- The summary is informational only: describe what was measured and what's flagged, don't diagnose or recommend treatment.`;

/** Turns any supported file into content blocks Claude can read. */
async function toContent(file: SourceFile): Promise<Anthropic.Beta.BetaContentBlockParam[]> {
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
  return [{ type: "document", source: { type: "text", media_type: "text/plain", data: (await officeText(file)) ?? "" } }];
}

export class ExtractionRefused extends Error {}

export async function claudeExtract(file: SourceFile): Promise<Extraction> {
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

