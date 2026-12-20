"use client";

import { useEffect, useRef, useState } from "react";
import type { CriterionLine, ScorePoint } from "@/lib/stats";

/** Width of an element, kept up to date, so charts draw crisp text at any size. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const fmtFull = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

function TableToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return <button type="button" className="link-btn" onClick={onToggle} aria-pressed={shown}>{shown ? "Show chart" : "Show as table"}</button>;
}

// ---------------------------------------------------------------------------
// Chair score over time: one series, 0-100 %, with the Best Delegate line.
// ---------------------------------------------------------------------------
const BEST = { value: 85, name: "Best Delegate" };

export function ScoreTrend({ points }: { points: ScorePoint[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const height = 240;
  const m = { top: 16, right: 16, bottom: 28, left: 36 };
  const w = Math.max(0, width - m.left - m.right);
  const h = height - m.top - m.bottom;
  const x = (i: number) => m.left + (points.length === 1 ? w / 2 : (i / (points.length - 1)) * w);
  const y = (v: number) => m.top + h - (v / 100) * h;
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.percent).toFixed(1)}`).join(" ");
  const tickEvery = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(w / 80))));

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - box.left;
    const i = points.length === 1 ? 0 : Math.round((px / box.width) * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, i)));
  }

  const hp = hover !== null ? points[hover] : null;

  return (
    <figure className="chart">
      <div className="chart-head">
        <figcaption>Chair score over time <span className="hint">(% of the rubric total)</span></figcaption>
        <TableToggle shown={table} onToggle={() => setTable(!table)} />
      </div>
      {table ? (
        <table className="data-table">
          <thead><tr><th>Date</th><th>Session</th><th>Score</th><th>Award band</th></tr></thead>
          <tbody>{[...points].reverse().map((p) => (
            <tr key={p.id}><td>{fmtFull(p.date)}</td><td>{p.title}</td><td>{p.percent}%</td><td>{p.award}</td></tr>
          ))}</tbody>
        </table>
      ) : (
        <div ref={ref} className="chart-box" style={{ height }}>
          {width > 0 && (
            <svg width={width} height={height} role="img"
              aria-label={`Chair score over ${points.length} sessions, latest ${points.at(-1)?.percent}%`}>
              {[0, 25, 50, 75, 100].map((v) => (
                <g key={v}>
                  <line x1={m.left} x2={m.left + w} y1={y(v)} y2={y(v)} className="grid" />
                  <text x={m.left - 8} y={y(v)} className="axis" textAnchor="end" dominantBaseline="middle">{v}</text>
                </g>
              ))}
              <line x1={m.left} x2={m.left + w} y1={y(BEST.value)} y2={y(BEST.value)} className="ref-line" />
              <text x={m.left + 6} y={y(BEST.value) - 6} className="axis">{BEST.name} {BEST.value}%</text>
              {points.map((p, i) => (i % tickEvery === 0 || i === points.length - 1) && (
                <text key={p.id} x={x(i)} y={height - 8} className="axis" textAnchor="middle">{fmtDate(p.date)}</text>
              ))}
              {hp && <line x1={x(hover!)} x2={x(hover!)} y1={m.top} y2={m.top + h} className="crosshair" />}
              {points.length > 1 && <path d={path} className="series-line" />}
              {points.map((p, i) => (
                <circle key={p.id} cx={x(i)} cy={y(p.percent)} r={hover === i ? 6 : 4.5} className="series-dot" />
              ))}
              {/* Direct label on the latest value */}
              {(() => {
                // Label the latest value; put it below the point when it would touch the reference line.
                const last = points.at(-1)!;
                const nearRef = Math.abs(y(last.percent) - y(BEST.value)) < 22 || last.percent > 90;
                return (
                  <text x={points.length === 1 ? x(0) : x(points.length - 1) - 8} y={y(last.percent) + (nearRef ? 20 : -12)}
                    className="value-label" textAnchor={points.length === 1 ? "middle" : "end"}>{last.percent}%</text>
                );
              })()}
              <rect x={m.left} y={m.top} width={w} height={h} fill="transparent" tabIndex={0}
                aria-label="Move along the chart to read each session"
                onPointerMove={onMove} onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(points.length - 1)} onBlur={() => setHover(null)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft") setHover((v) => Math.max(0, (v ?? 0) - 1));
                  if (e.key === "ArrowRight") setHover((v) => Math.min(points.length - 1, (v ?? -1) + 1));
                }} />
            </svg>
          )}
          {hp && (
            <div className="tooltip" style={{ left: Math.min(Math.max(x(hover!), 90), width - 90), top: Math.max(0, y(hp.percent) - 70) }}>
              <strong>{hp.percent}%</strong>
              <span>{hp.award}</span>
              <span className="hint">{fmtFull(hp.date)}</span>
            </div>
          )}
        </div>
      )}
    </figure>
  );
}

// ---------------------------------------------------------------------------
// Latest score per rubric criterion, with the change since the first session.
// ---------------------------------------------------------------------------
export function CriteriaBars({ lines }: { lines: CriterionLine[] }) {
  const [table, setTable] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  return (
    <figure className="chart">
      <div className="chart-head">
        <figcaption>Latest score by criterion</figcaption>
        <TableToggle shown={table} onToggle={() => setTable(!table)} />
      </div>
      {table ? (
        <table className="data-table">
          <thead><tr><th>Criterion</th><th>Latest</th><th>First</th><th>Change</th></tr></thead>
          <tbody>{lines.map((l) => (
            <tr key={l.criterion}><td>{l.criterion}</td><td>{l.latest} / {l.max}</td>
              <td>{l.first === null ? "–" : `${l.first} / ${l.max}`}</td>
              <td>{l.first === null ? "–" : signed(l.latest - l.first)}</td></tr>
          ))}</tbody>
        </table>
      ) : (
        <ul className="bars">
          {lines.map((l) => {
            const change = l.first === null ? null : l.latest - l.first;
            return (
              <li key={l.criterion} tabIndex={0} className={hover === l.criterion ? "hover" : ""}
                onPointerEnter={() => setHover(l.criterion)} onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(l.criterion)} onBlur={() => setHover(null)}
                aria-label={`${l.criterion}: ${l.latest} out of ${l.max}${change === null ? "" : `, ${signed(change)} since your first session`}`}>
                <span className="bar-name">{l.criterion}</span>
                <span className="bar-track">
                  <span className="bar-fill" style={{ width: `${(100 * l.latest) / l.max}%` }} />
                </span>
                <span className="bar-value">{l.latest}/{l.max}</span>
                <span className="bar-change">{change === null ? "" : signed(change)}</span>
              </li>
            );
          })}
        </ul>
      )}
      {!table && lines.some((l) => l.first !== null) && <p className="hint">The number on the right is the change since your first Chair score.</p>}
    </figure>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : n === 0 ? "±0" : `${n}`);
