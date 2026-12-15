import { cn } from "@/lib/utils";

/**
 * Lightweight SVG charts (no client JS). Each has an accessible data table
 * fallback via <title>/<desc> and a visually hidden table for screen readers.
 */

const BRAND = ["#0c5814", "#f1b10f", "#b80205", "#2f6f8f", "#8a6a2f", "#6b645a"];

export interface Point {
  label: string;
  value: number;
}

function SrTable({ caption, data, format }: { caption: string; data: Point[]; format: (n: number) => string }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <tbody>
        {data.map((d) => (
          <tr key={d.label}>
            <th scope="row">{d.label}</th>
            <td>{format(d.value)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function niceMax(max: number) {
  if (max <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  const n = max / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

const compact = (n: number) => new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);

/** Vertical bars — e.g. donations per month. */
export function BarChart({
  data,
  caption,
  format = compact,
  height = 220,
  color = BRAND[0],
}: {
  data: Point[];
  caption: string;
  format?: (n: number) => string;
  height?: number;
  color?: string;
}) {
  const W = 640;
  const H = height;
  const pad = { t: 12, r: 8, b: 28, l: 44 };
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const step = iw / Math.max(1, data.length);
  const bw = Math.min(42, step * 0.62);
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const labelEvery = Math.ceil(data.length / 12);

  return (
    <figure className="min-w-0">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={caption} className="h-auto w-full">
        {ticks.map((t) => {
          const y = pad.t + ih - t * ih;
          return (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} stroke="#e7e5e4" />
              <text x={pad.l - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#78716c">
                {compact(max * t)}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const h = (d.value / max) * ih;
          const x = pad.l + i * step + (step - bw) / 2;
          return (
            <g key={d.label}>
              <rect x={x} y={pad.t + ih - h} width={bw} height={Math.max(0, h)} rx={4} fill={color}>
                <title>{`${d.label}: ${format(d.value)}`}</title>
              </rect>
              {i % labelEvery === 0 && (
                <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#78716c">
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <SrTable caption={caption} data={data} format={format} />
    </figure>
  );
}

/** Line + area — e.g. cumulative giving over time. */
export function LineChart({ data, caption, format = compact, height = 220 }: { data: Point[]; caption: string; format?: (n: number) => string; height?: number }) {
  const W = 640;
  const H = height;
  const pad = { t: 12, r: 12, b: 28, l: 44 };
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const x = (i: number) => pad.l + (data.length <= 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (v: number) => pad.t + ih - (v / max) * ih;
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(" ");
  const area = data.length ? `${line} L${x(data.length - 1)},${pad.t + ih} L${x(0)},${pad.t + ih} Z` : "";
  const labelEvery = Math.ceil(data.length / 10);
  return (
    <figure className="min-w-0">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={caption} className="h-auto w-full">
        <defs>
          <linearGradient id="lc-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={BRAND[1]} stopOpacity="0.35" />
            <stop offset="1" stopColor={BRAND[1]} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={pad.t + ih - t * ih} y2={pad.t + ih - t * ih} stroke="#e7e5e4" />
            <text x={pad.l - 8} y={pad.t + ih - t * ih + 4} textAnchor="end" fontSize="11" fill="#78716c">
              {compact(max * t)}
            </text>
          </g>
        ))}
        {area && <path d={area} fill="url(#lc-fill)" />}
        {line && <path d={line} fill="none" stroke={BRAND[0]} strokeWidth="2.5" strokeLinejoin="round" />}
        {data.map((d, i) => (
          <g key={d.label}>
            <circle cx={x(i)} cy={y(d.value)} r="3" fill={BRAND[0]}>
              <title>{`${d.label}: ${format(d.value)}`}</title>
            </circle>
            {i % labelEvery === 0 && (
              <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#78716c">
                {d.label}
              </text>
            )}
          </g>
        ))}
      </svg>
      <SrTable caption={caption} data={data} format={format} />
    </figure>
  );
}

/** Donut with legend — shares (payment method, campaign, local vs international). */
export function DonutChart({ data, caption, format = compact, className }: { data: Point[]; caption: string; format?: (n: number) => string; className?: string }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const R = 52;
  const C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <figure className={cn("flex min-w-0 flex-col items-center gap-5 sm:flex-row sm:items-center", className)}>
      <svg viewBox="0 0 140 140" role="img" aria-label={caption} className="size-36 shrink-0 -rotate-90">
        <circle cx="70" cy="70" r={R} fill="none" stroke="#f5f5f4" strokeWidth="20" />
        {total > 0 &&
          data.map((d, i) => {
            const len = (d.value / total) * C;
            const el = (
              <circle
                key={d.label}
                cx="70"
                cy="70"
                r={R}
                fill="none"
                stroke={BRAND[i % BRAND.length]}
                strokeWidth="20"
                strokeDasharray={`${len} ${C - len}`}
                strokeDashoffset={-offset}
              >
                <title>{`${d.label}: ${format(d.value)}`}</title>
              </circle>
            );
            offset += len;
            return el;
          })}
      </svg>
      <ul className="w-full min-w-0 space-y-2 text-sm">
        {data.length === 0 && <li className="text-stone-500">No data yet.</li>}
        {data.map((d, i) => (
          <li key={d.label} className="flex items-center gap-2">
            <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: BRAND[i % BRAND.length] }} />
            <span className="min-w-0 flex-1 truncate text-stone-700">{d.label}</span>
            <span className="font-medium text-stone-900 tabular-nums">{format(d.value)}</span>
            <span className="w-11 text-right text-xs text-stone-500 tabular-nums">{total ? Math.round((d.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
      <SrTable caption={caption} data={data} format={format} />
    </figure>
  );
}

/** Horizontal bar list — top campaigns, etc. */
export function BarList({ data, format = compact }: { data: Point[]; format?: (n: number) => string }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <ul className="space-y-3">
      {data.length === 0 && <li className="text-sm text-stone-500">No data yet.</li>}
      {data.map((d) => (
        <li key={d.label} className="text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate text-stone-700">{d.label}</span>
            <span className="font-medium text-stone-900 tabular-nums">{format(d.value)}</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-stone-100">
            <div className="h-full rounded-full bg-green-700" style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
