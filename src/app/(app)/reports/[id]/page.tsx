import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { profiles, reports, results } from "@/db/schema";
import { requireUserId } from "@/lib/auth";
import type { Extraction } from "@/lib/extract-types";
import { EXTRACTOR } from "@/lib/extract";
import { deleteReport } from "../actions";
import { reopenReview } from "./actions";
import { ExtractButton } from "./extract-button";
import { ReviewTable } from "./review-table";

const FLAG_STYLE: Record<string, string> = {
  high: "text-red-600", low: "text-amber-600", abnormal: "text-red-600", normal: "text-teal-700",
};

export default async function ReportPage({ params }: PageProps<"/reports/[id]">) {
  const userId = await requireUserId();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const r = await db.query.reports.findFirst({ where: and(eq(reports.id, id), eq(reports.userId, userId)) });
  if (!r) notFound();

  const x = r.extractionRaw as Partial<Extraction> | null;
  const profile = await db.query.profiles.findFirst({ where: eq(profiles.userId, userId) });
  const nameMismatch =
    x?.patient_name && profile?.fullName &&
    !x.patient_name.toLowerCase().includes(profile.fullName.toLowerCase().split(" ")[0]);
  const rows = r.status === "confirmed"
    ? await db.select().from(results).where(eq(results.reportId, id)).orderBy(asc(results.analyteName))
    : [];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{r.title}</h1>
          <p className="text-sm text-zinc-500">{[r.source, r.collectedOn, r.fileName].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex gap-2">
          {r.fileKey && <a href={`/reports/${r.id}/file`} target="_blank" className="btn">View original</a>}
          <form action={deleteReport.bind(null, r.id)}>
            <button className="btn text-red-600">Delete</button>
          </form>
        </div>
      </div>

      {x?.is_health_report === false && (
        <div className="card border-amber-400 text-sm">This doesn&apos;t look like a medical report. Check you uploaded the right file.</div>
      )}
      {nameMismatch && (
        <div className="card border-amber-400 text-sm">
          The report is for &quot;{x!.patient_name}&quot;, which doesn&apos;t match your profile name.
        </div>
      )}
      {r.summary && (
        <div className="card text-sm">
          <h2 className="mb-1 font-medium">Summary</h2>
          <p>{r.summary}</p>
          {!!x?.findings?.length && (
            <ul className="mt-2 list-disc pl-5">{x.findings.map((f, i) => <li key={i}>{f}</li>)}</ul>
          )}
          <p className="mt-2 text-xs text-zinc-500">For information only. Talk to your doctor about what results mean for you.</p>
        </div>
      )}

      {(r.status === "uploaded" || r.status === "failed" || r.status === "extracting") && (
        <div className="space-y-2">
          {r.status === "failed" && <p className="text-sm text-red-600">Couldn&apos;t read this report: {r.error}</p>}
          <p className="text-sm text-zinc-500">
            {EXTRACTOR === "claude"
              ? "Reading sends this file to the Anthropic API to pull out the values."
              : "The values are read on this computer. Nothing is sent anywhere."}{" "}
            You review everything before it&apos;s saved.
          </p>
          <ExtractButton id={r.id} retry={r.status !== "uploaded"} />
        </div>
      )}

      {r.status === "review" && <ReviewTable id={r.id} initial={x?.results ?? []} />}

      {r.status === "confirmed" && (
        <div className="space-y-3">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-zinc-500">
              <tr><th className="py-1">Test</th><th>Value</th><th>Reference</th><th>Flag</th><th>As printed</th></tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-zinc-200 dark:border-zinc-800">
                  <td className="py-1.5">{row.analyteName}</td>
                  <td>{row.value ?? row.rawValue} {row.unit}</td>
                  <td className="text-zinc-500">{row.refLow ?? ""}{row.refLow || row.refHigh ? "–" : ""}{row.refHigh ?? ""}</td>
                  <td className={FLAG_STYLE[row.flag ?? ""]}>{row.flag ?? ""}</td>
                  <td className="text-zinc-500">{row.rawName}: {row.rawValue} {row.rawUnit}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <form action={reopenReview.bind(null, r.id)}>
            <button className="btn">Edit values</button>
          </form>
        </div>
      )}
    </div>
  );
}
