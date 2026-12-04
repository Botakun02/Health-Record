import "server-only";
import type { Extraction } from "./extract-types";
import { localPages, type SourceFile } from "./file-text";
import { parseReport } from "./local-extract/parse";

export { computeFlag, ExtractedResult, Extraction } from "./extract-types";

/** Which engine reads reports: "local" (free OCR on this machine, the default) or "claude" (needs ANTHROPIC_API_KEY). */
export const EXTRACTOR = process.env.EXTRACTOR === "claude" ? "claude" : "local";

export async function extractReport(file: SourceFile): Promise<Extraction> {
  if (EXTRACTOR === "claude") {
    const { claudeExtract } = await import("./claude-extract");
    return claudeExtract(file);
  }
  return parseReport(await localPages(file));
}
