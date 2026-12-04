"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { reports } from "@/db/schema";
import { requireUserId } from "@/lib/auth";
import { saveFile, removeFile } from "@/lib/storage";
import { audit } from "@/lib/audit";

export type UploadState = { error?: string } | undefined;

const MAX_BYTES = 20 * 1024 * 1024; // keeps the base64 request under the API's 32 MB cap
// PDFs and images go to Claude as-is; Word, Excel and text exports are converted to text first.
// iPhone HEIC photos: export as JPEG for now.
const ACCEPTED = [
  "application/pdf",
  "image/jpeg", "image/png", "image/webp", "image/gif",
  "text/plain", "text/csv", "application/json", "application/xml", "text/xml",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

export async function uploadReport(_: UploadState, form: FormData): Promise<UploadState> {
  const userId = await requireUserId();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file to upload." };
  if (file.size > MAX_BYTES) return { error: "Files up to 20 MB are supported." };
  if (!ACCEPTED.includes(file.type)) return { error: `This file type (${file.type || "unknown"}) isn't supported yet.` };

  const { fileKey, sha256 } = await saveFile(Buffer.from(await file.arrayBuffer()));
  const dupe = await db.query.reports.findFirst({
    where: and(eq(reports.userId, userId), eq(reports.fileSha256, sha256)),
  });
  if (dupe) {
    await removeFile(fileKey);
    return { error: "You've already uploaded this file." };
  }

  const collectedOn = String(form.get("collectedOn") || "") || null;
  const [r] = await db
    .insert(reports)
    .values({
      userId,
      title: String(form.get("title") || "") || file.name,
      source: String(form.get("source") || "") || null,
      collectedOn,
      fileKey,
      fileName: file.name,
      mimeType: file.type,
      fileSha256: sha256,
    })
    .returning({ id: reports.id });
  await audit(userId, "report.upload", r.id);
  revalidatePath("/reports");
  redirect(`/reports/${r.id}`);
}

export async function deleteReport(id: string) {
  const userId = await requireUserId();
  const [r] = await db
    .delete(reports)
    .where(and(eq(reports.id, id), eq(reports.userId, userId)))
    .returning({ fileKey: reports.fileKey });
  if (r?.fileKey) await removeFile(r.fileKey);
  await audit(userId, "report.delete", id);
  revalidatePath("/reports");
  redirect("/reports");
}

/** Creates an empty report for typing values in by hand. */
export async function createManualReport(form: FormData) {
  const userId = await requireUserId();
  const [r] = await db
    .insert(reports)
    .values({
      userId,
      title: String(form.get("title") || "") || "Manual entry",
      collectedOn: String(form.get("collectedOn") || "") || null,
      status: "review",
      extractionRaw: { results: [] },
    })
    .returning({ id: reports.id });
  await audit(userId, "report.manual", r.id);
  redirect(`/reports/${r.id}`);
}
