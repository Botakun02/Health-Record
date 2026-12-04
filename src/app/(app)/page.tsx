import Link from "next/link";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { reports } from "@/db/schema";
import { requireUserId } from "@/lib/auth";

export default async function Overview() {
  const userId = await requireUserId();
  const [{ n }] = await db.select({ n: count() }).from(reports).where(eq(reports.userId, userId));
  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold">Overview</h1>
      {n === 0 ? (
        <div className="card text-sm">
          No reports yet. <Link href="/reports" className="text-teal-700 underline">Upload your first report</Link>{" "}
          to see trends and flags here.
        </div>
      ) : (
        <p className="text-sm text-zinc-500">{n} report(s) stored. Trend analysis is coming next.</p>
      )}
    </div>
  );
}
