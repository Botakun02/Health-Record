import "server-only";
import { and, asc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { reports, results } from "@/db/schema";

export type Point = { date: string; value: number; reportId: string; flag: string | null };
export type Trend = {
  key: string;
  name: string;
  unit: string | null;
  points: Point[];
  refLow: number | null;  // from the most recent result
  refHigh: number | null;
  latest: Point;
  status: "high" | "low" | "normal" | "unknown";
  change: number | null;  // relative change from previous to latest, e.g. 0.25 = +25%
};

const BIG_CHANGE = 0.2;

/** Groups confirmed numeric results into one trend per analyte + unit. */
export async function getTrends(userId: string): Promise<Trend[]> {
  const rows = await db
    .select({
      code: results.analyteCode,
      name: results.analyteName,
      unit: results.unit,
      value: results.value,
      refLow: results.refLow,
      refHigh: results.refHigh,
      flag: results.flag,
      date: results.observedOn,
      reportId: results.reportId,
    })
    .from(results)
    .innerJoin(reports, eq(reports.id, results.reportId))
    .where(and(eq(results.userId, userId), eq(reports.status, "confirmed"), isNotNull(results.value), isNotNull(results.observedOn)))
    .orderBy(asc(results.observedOn));

  const groups = new Map<string, typeof rows>();
  for (const r of rows) {
    // Same analyte in a different unit stays a separate trend rather than being mixed on one axis.
    const key = `${r.code ?? (r.name ?? "").toLowerCase()}|${r.unit ?? ""}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }

  const num = (s: string | null) => (s == null ? null : Number(s));
  return [...groups.entries()]
    .map(([key, g]) => {
      const points = g.map((r) => ({ date: r.date!, value: Number(r.value), reportId: r.reportId, flag: r.flag }));
      const last = g[g.length - 1];
      const latest = points[points.length - 1];
      const prev = points.length > 1 ? points[points.length - 2] : null;
      const status: Trend["status"] =
        latest.flag === "high" || latest.flag === "abnormal" ? "high"
        : latest.flag === "low" ? "low"
        : latest.flag === "normal" ? "normal" : "unknown";
      return {
        key,
        name: last.name ?? "Unknown test",
        unit: last.unit,
        points,
        refLow: num(last.refLow),
        refHigh: num(last.refHigh),
        latest,
        status,
        change: prev && prev.value !== 0 ? (latest.value - prev.value) / Math.abs(prev.value) : null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function needsAttention(trends: Trend[]) {
  return trends.filter((t) => t.status === "high" || t.status === "low" || Math.abs(t.change ?? 0) >= BIG_CHANGE);
}
