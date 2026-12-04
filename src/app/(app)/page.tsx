import Link from "next/link";
import { count, desc, eq, and } from "drizzle-orm";
import { db } from "@/db";
import { profiles, reports } from "@/db/schema";
import { requireUserId } from "@/lib/auth";
import { getTrends, needsAttention, type Trend } from "@/lib/analysis";
import { TrendChart } from "./trend-chart";

const STATUS = {
  high: { icon: "▲", label: "Above range", cls: "text-red-600 dark:text-red-400" },
  low: { icon: "▼", label: "Below range", cls: "text-amber-700 dark:text-amber-400" },
  normal: { icon: "●", label: "In range", cls: "text-teal-700 dark:text-teal-400" },
  unknown: { icon: "○", label: "No range", cls: "text-zinc-500" },
} as const;

const fmt = (v: number) => Number(v.toPrecision(4)).toString();
const pct = (c: number) => `${c > 0 ? "+" : ""}${Math.round(c * 100)}%`;

function age(dob: string | null | undefined) {
  if (!dob) return null;
  const d = new Date(dob);
  const n = new Date();
  return n.getFullYear() - d.getFullYear() - (n < new Date(n.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0);
}

function Status({ t }: { t: Trend }) {
  const s = STATUS[t.status];
  return <span className={`text-xs ${s.cls}`}>{s.icon} {s.label}</span>;
}

export default async function Overview() {
  const userId = await requireUserId();
  const [[{ n }], [{ pending }], profile, trends, latestReport] = await Promise.all([
    db.select({ n: count() }).from(reports).where(and(eq(reports.userId, userId), eq(reports.status, "confirmed"))),
    db.select({ pending: count() }).from(reports).where(and(eq(reports.userId, userId), eq(reports.status, "review"))),
    db.query.profiles.findFirst({ where: eq(profiles.userId, userId) }),
    getTrends(userId),
    db.query.reports.findFirst({
      where: and(eq(reports.userId, userId), eq(reports.status, "confirmed")),
      orderBy: [desc(reports.collectedOn)],
    }),
  ]);
  const attention = needsAttention(trends);
  const bmi =
    profile?.heightCm && profile?.weightKg
      ? Number(profile.weightKg) / (Number(profile.heightCm) / 100) ** 2
      : null;

  if (n === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Overview</h1>
        <div className="card text-sm">
          {pending > 0 ? (
            <>You have {pending} report(s) waiting for review. <Link href="/reports" className="text-teal-700 underline">Review them</Link> to see trends here.</>
          ) : (
            <>No reports yet. <Link href="/reports" className="text-teal-700 underline">Upload your first report</Link> to see trends and flags here.</>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Overview{profile?.fullName ? `, ${profile.fullName.split(" ")[0]}` : ""}</h1>

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="card">
          <div className="label">Reports</div>
          <div className="text-2xl font-semibold tabular-nums">{n}</div>
          {pending > 0 && <Link href="/reports" className="text-xs text-teal-700 underline">{pending} to review</Link>}
        </div>
        <div className="card">
          <div className="label">Tests tracked</div>
          <div className="text-2xl font-semibold tabular-nums">{trends.length}</div>
        </div>
        <div className="card">
          <div className="label">Need attention</div>
          <div className="text-2xl font-semibold tabular-nums">{attention.length}</div>
        </div>
        <div className="card">
          <div className="label">{bmi ? "BMI" : "Age"}</div>
          <div className="text-2xl font-semibold tabular-nums">{bmi ? bmi.toFixed(1) : age(profile?.dateOfBirth) ?? "—"}</div>
          {!profile?.dateOfBirth && <Link href="/profile" className="text-xs text-teal-700 underline">Complete profile</Link>}
        </div>
      </section>

      {attention.length > 0 && (
        <section>
          <h2 className="mb-2 font-medium">Worth a look</h2>
          <ul className="card divide-y divide-zinc-200 p-0 text-sm dark:divide-zinc-800">
            {attention.map((t) => (
              <li key={t.key} className="flex items-center justify-between px-5 py-2.5">
                <span>{t.name}</span>
                <span className="flex items-center gap-4">
                  <span className="tabular-nums">{fmt(t.latest.value)} {t.unit}</span>
                  {t.change != null && Math.abs(t.change) >= 0.2 && (
                    <span className="text-xs text-zinc-500">{pct(t.change)} since last</span>
                  )}
                  <Status t={t} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {latestReport?.summary && (
        <section className="card text-sm">
          <h2 className="mb-1 font-medium">
            Latest report: <Link href={`/reports/${latestReport.id}`} className="underline">{latestReport.title}</Link>
          </h2>
          <p>{latestReport.summary}</p>
        </section>
      )}

      <section>
        <h2 className="mb-2 font-medium">Trends</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {trends.map((t) => (
            <div key={t.key} className="card space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="truncate text-sm font-medium" title={t.name}>{t.name}</h3>
                <Status t={t} />
              </div>
              <div className="text-xl font-semibold tabular-nums">
                {fmt(t.latest.value)} <span className="text-sm font-normal text-zinc-500">{t.unit}</span>
              </div>
              <TrendChart points={t.points} refLow={t.refLow} refHigh={t.refHigh} unit={t.unit} name={t.name} />
              <details className="text-xs text-zinc-500">
                <summary className="cursor-pointer">
                  {t.points.length} result{t.points.length === 1 ? "" : "s"}
                  {(t.refLow != null || t.refHigh != null) && ` · range ${t.refLow ?? ""}–${t.refHigh ?? ""}`}
                </summary>
                <table className="mt-1 w-full">
                  <tbody>
                    {t.points.map((p, i) => (
                      <tr key={i}>
                        <td><Link href={`/reports/${p.reportId}`} className="underline">{p.date}</Link></td>
                        <td className="text-right tabular-nums">{fmt(p.value)} {t.unit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </div>
          ))}
        </div>
      </section>
      <p className="text-xs text-zinc-500">For information only. Talk to your doctor about what your results mean for you.</p>
    </div>
  );
}
