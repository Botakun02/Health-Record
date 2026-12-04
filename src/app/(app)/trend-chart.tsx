"use client";

import { useState } from "react";

type Point = { date: string; value: number };

const W = 320;
const H = 120;
const PAD = { top: 10, right: 12, bottom: 20, left: 36 };

const fmt = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : Number(v.toPrecision(3)).toString());
const fmtDate = (d: string) =>
  new Date(d + "T00:00:00").toLocaleDateString(undefined, { month: "short", year: "2-digit" });

/** One analyte over time: 2px line, 8px markers, reference range as a recessive band, hover crosshair. */
export function TrendChart({
  points, refLow, refHigh, unit, name,
}: { points: Point[]; refLow: number | null; refHigh: number | null; unit: string | null; name: string }) {
  const [hover, setHover] = useState<number | null>(null);

  const values = points.map((p) => p.value);
  let lo = Math.min(...values, refLow ?? Infinity);
  let hi = Math.max(...values, refHigh ?? -Infinity);
  if (lo === hi) { lo -= 1; hi += 1; }
  const span = hi - lo;
  lo -= span * 0.1;
  hi += span * 0.1;

  const t = points.map((p) => new Date(p.date + "T00:00:00").getTime());
  const t0 = Math.min(...t);
  const t1 = Math.max(...t);
  const x = (i: number) =>
    t1 === t0 ? (PAD.left + W - PAD.right) / 2 : PAD.left + ((t[i] - t0) / (t1 - t0)) * (W - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * (H - PAD.top - PAD.bottom);
  const bandTop = y(refHigh ?? hi);
  const bandBottom = y(refLow ?? lo);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.value)}`).join("");

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    let best = 0;
    points.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i; });
    setHover(best);
  };

  const h = hover == null ? null : points[hover];
  const outOfRange = (v: number) => (refHigh != null && v > refHigh) || (refLow != null && v < refLow);

  return (
    <div className="viz-root relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${name} over time`}>
        {(refLow != null || refHigh != null) && (
          <rect x={PAD.left} y={bandTop} width={W - PAD.left - PAD.right} height={Math.max(0, bandBottom - bandTop)} fill="var(--band)" />
        )}
        {(refLow != null || refHigh != null
          ? [refLow, refHigh].filter((v): v is number => v != null)
          : [Math.min(...values), Math.max(...values)].filter((v, i, a) => a.indexOf(v) === i)
        ).map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="var(--grid)" strokeWidth={1} />
            <text x={PAD.left - 4} y={y(v) + 3} textAnchor="end" fontSize={9} fill="var(--text-secondary)">{fmt(v)}</text>
          </g>
        ))}
        <line x1={PAD.left} x2={W - PAD.right} y1={H - PAD.bottom} y2={H - PAD.bottom} stroke="var(--axis)" strokeWidth={1} />
        <text x={x(0)} y={H - 6} fontSize={9} fill="var(--text-secondary)" textAnchor={points.length > 1 ? "start" : "middle"}>{fmtDate(points[0].date)}</text>
        {points.length > 1 && (
          <text x={x(points.length - 1)} y={H - 6} fontSize={9} fill="var(--text-secondary)" textAnchor="end">
            {fmtDate(points[points.length - 1].date)}
          </text>
        )}
        {h && <line x1={x(hover!)} x2={x(hover!)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--axis)" strokeWidth={1} />}
        <path d={path} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle
            key={i}
            cx={x(i)}
            cy={y(p.value)}
            r={hover === i ? 5 : 4}
            fill={outOfRange(p.value) ? "var(--critical)" : "var(--series-1)"}
            stroke="var(--surface-1)"
            strokeWidth={2}
          />
        ))}
        <rect x={0} y={0} width={W} height={H} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
      </svg>
      {h && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs shadow-sm dark:border-zinc-700 dark:bg-zinc-900"
          style={{ left: `${(x(hover!) / W) * 100}%`, top: 0 }}
        >
          <div className="font-medium tabular-nums">{fmt(h.value)} {unit}</div>
          <div className="text-zinc-500">{new Date(h.date + "T00:00:00").toLocaleDateString()}</div>
        </div>
      )}
    </div>
  );
}
