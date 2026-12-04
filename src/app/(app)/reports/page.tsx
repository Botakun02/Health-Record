import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { reports } from "@/db/schema";
import { requireUserId } from "@/lib/auth";
import { UploadForm } from "./upload-form";
import { createManualReport } from "./actions";

const STATUS_LABEL: Record<string, string> = {
  uploaded: "Waiting to be read",
  extracting: "Reading…",
  review: "Needs your review",
  confirmed: "Confirmed",
  failed: "Couldn't read",
};

export default async function ReportsPage() {
  const userId = await requireUserId();
  const rows = await db
    .select()
    .from(reports)
    .where(eq(reports.userId, userId))
    .orderBy(desc(reports.collectedOn), desc(reports.createdAt));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="mb-4 text-2xl font-semibold">Reports</h1>
        <UploadForm />
        <form action={createManualReport} className="mt-3 flex items-end gap-3 text-sm">
          <div>
            <label className="label" htmlFor="m-title">No file? Type values in</label>
            <input id="m-title" name="title" placeholder="e.g. Home BP readings" className="input" />
          </div>
          <input name="collectedOn" type="date" aria-label="Date" className="input w-44" />
          <button className="btn">Enter manually</button>
        </form>
      </div>
      <table className="w-full text-sm">
        <thead className="text-left text-zinc-500">
          <tr><th className="py-2">Report</th><th>Lab</th><th>Sample date</th><th>Status</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-zinc-200 dark:border-zinc-800">
              <td className="py-2"><Link href={`/reports/${r.id}`} className="text-teal-700 underline">{r.title}</Link></td>
              <td>{r.source ?? "—"}</td>
              <td>{r.collectedOn ?? "—"}</td>
              <td>{STATUS_LABEL[r.status]}</td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr><td colSpan={4} className="py-6 text-center text-zinc-500">No reports yet.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
