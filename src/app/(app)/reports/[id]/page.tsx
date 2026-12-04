import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { reports } from "@/db/schema";
import { requireUserId } from "@/lib/auth";
import { deleteReport } from "../actions";

export default async function ReportPage({ params }: PageProps<"/reports/[id]">) {
  const userId = await requireUserId();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const r = await db.query.reports.findFirst({ where: and(eq(reports.id, id), eq(reports.userId, userId)) });
  if (!r) notFound();

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{r.title}</h1>
          <p className="text-sm text-zinc-500">
            {[r.source, r.collectedOn, r.fileName].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="flex gap-2">
          {r.fileKey && <a href={`/reports/${r.id}/file`} target="_blank" className="btn">View original</a>}
          <form action={deleteReport.bind(null, r.id)}>
            <button className="btn text-red-600">Delete</button>
          </form>
        </div>
      </div>
      <div className="card text-sm text-zinc-500">
        Status: {r.status}. Reading values from the report is the next step being built.
      </div>
    </div>
  );
}
