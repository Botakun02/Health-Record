"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import * as z from "zod";
import Anthropic from "@anthropic-ai/sdk";
import { db } from "@/db";
import { reports, results } from "@/db/schema";
import { requireUserId } from "@/lib/auth";
import { loadFile } from "@/lib/storage";
import { audit } from "@/lib/audit";
import { computeFlag, EXTRACTOR, extractReport, ExtractedResult, type Extraction } from "@/lib/extract";

async function ownReport(userId: string, id: string) {
  const r = await db.query.reports.findFirst({ where: and(eq(reports.id, id), eq(reports.userId, userId)) });
  if (!r) throw new Error("Report not found");
  return r;
}

/** Reads values from the stored file and saves them for review. */
export async function runExtraction(id: string): Promise<{ error?: string }> {
  const userId = await requireUserId();
  const r = await ownReport(userId, id);
  if (!r.fileKey || !r.mimeType) return { error: "This report has no file to read." };
  if (EXTRACTOR === "claude" && !process.env.ANTHROPIC_API_KEY) {
    return { error: "EXTRACTOR=claude needs ANTHROPIC_API_KEY in .env." };
  }

  await db.update(reports).set({ status: "extracting", error: null }).where(eq(reports.id, id));
  await audit(userId, `report.extract.${EXTRACTOR}`, id); // with "claude", the file is sent to the Anthropic API
  try {
    const x = await extractReport({ data: await loadFile(r.fileKey), mimeType: r.mimeType });
    await db
      .update(reports)
      .set({
        status: "review",
        extractionRaw: x,
        summary: x.summary,
        collectedOn: r.collectedOn ?? x.collected_on,
        source: r.source ?? x.lab_name,
        title: r.title === r.fileName && x.report_title ? x.report_title : r.title,
      })
      .where(eq(reports.id, id));
  } catch (e) {
    // Keep only the error class/message, never document contents.
    const msg =
      e instanceof Anthropic.AuthenticationError ? "The Anthropic API key was rejected."
      : e instanceof Anthropic.RateLimitError ? "Rate limited by the API. Try again in a minute."
      : e instanceof Anthropic.APIError ? `API error ${e.status}.`
      : e instanceof Error ? e.message : "Unknown error.";
    await db.update(reports).set({ status: "failed", error: msg }).where(eq(reports.id, id));
    return { error: msg };
  } finally {
    revalidatePath(`/reports/${id}`);
  }
  return {};
}

const ReviewRow = ExtractedResult.extend({
  raw_name: z.string().trim().min(1, { error: "Every row needs a test name." }),
  raw_value: z.string().trim().min(1, { error: "Every row needs a value." }),
});

/** Saves the reviewed rows as the report's live results. */
export async function confirmResults(id: string, rows: unknown): Promise<{ error?: string }> {
  const userId = await requireUserId();
  const r = await ownReport(userId, id);
  const parsed = z.array(ReviewRow).safeParse(rows);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const num = (n: number | null) => (n == null ? null : String(n));

  await db.transaction(async (tx) => {
    await tx.delete(results).where(eq(results.reportId, id));
    if (parsed.data.length) {
      await tx.insert(results).values(
        parsed.data.map((x) => ({
          userId,
          reportId: id,
          rawName: x.raw_name,
          rawValue: x.raw_value,
          rawUnit: x.raw_unit,
          rawRange: x.raw_range,
          analyteCode: x.loinc_code,
          analyteName: x.analyte_name || x.raw_name,
          value: num(x.value),
          unit: x.unit,
          refLow: num(x.ref_low),
          refHigh: num(x.ref_high),
          flag: computeFlag(x),
          observedOn: x.observed_on ?? r.collectedOn,
          page: x.page,
        })),
      );
    }
    const prev = (r.extractionRaw as Extraction | null) ?? null;
    await tx
      .update(reports)
      .set({ status: "confirmed", extractionRaw: prev ? { ...prev, results: parsed.data } : { results: parsed.data } })
      .where(eq(reports.id, id));
  });
  await audit(userId, "report.confirm", id);
  revalidatePath(`/reports/${id}`);
  revalidatePath("/");
  return {};
}

/** Lets a confirmed report be edited again. */
export async function reopenReview(id: string) {
  const userId = await requireUserId();
  await ownReport(userId, id);
  await db.update(reports).set({ status: "review" }).where(eq(reports.id, id));
  revalidatePath(`/reports/${id}`);
}
