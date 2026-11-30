import { useState } from "react";
import { AlertTriangle, Check, Clock, X } from "lucide-react";

import { bucketsFor, type Period } from "../meal-logs/period";
import type { MealLog, MealReaction } from "../meal-logs/types";

type Counts = { approved: number; warning: number; rejected: number; pending: number; total: number };

function countLogs(logs: MealLog[]): Counts {
  const counts: Counts = { approved: 0, warning: 0, rejected: 0, pending: 0, total: logs.length };
  for (const log of logs) {
    if (log.reaction) counts[log.reaction] += 1;
    else counts.pending += 1;
  }
  return counts;
}

// Ordem de empilhamento (de baixo para cima) e cores de status — sempre
// acompanhadas de ícone + rótulo na legenda, nunca só a cor.
const SEGMENTS: { key: MealReaction | "pending"; label: string; bar: string; icon: React.ReactNode }[] = [
  { key: "approved", label: "Aprovadas", bar: "bg-green-500", icon: <Check className="h-3 w-3 text-green-600" /> },
  { key: "warning", label: "Atenção", bar: "bg-yellow-400", icon: <AlertTriangle className="h-3 w-3 text-yellow-600" /> },
  { key: "rejected", label: "Reprovadas", bar: "bg-red-500", icon: <X className="h-3 w-3 text-red-600" /> },
  { key: "pending", label: "Aguardando", bar: "bg-gray-300", icon: <Clock className="h-3 w-3 text-gray-400" /> },
];

const CHART_HEIGHT = 112;

function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl bg-gray-50 px-3 py-2.5">
      <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">{label}</p>
      <p className="mt-0.5 text-xl font-bold text-gray-900">{value}</p>
      {hint && <p className="text-[11px] text-gray-400">{hint}</p>}
    </div>
  );
}

export default function MealLogSummary({ logs, period }: { logs: MealLog[]; period: Period }) {
  const [hovered, setHovered] = useState<string | null>(null);
  const totals = countLogs(logs);
  const reviewed = totals.approved + totals.warning + totals.rejected;
  const approvalPct = reviewed > 0 ? Math.round((totals.approved / reviewed) * 100) : null;

  const buckets = bucketsFor(period).map((b) => ({
    ...b,
    counts: countLogs(logs.filter((log) => {
      const t = new Date(log.eaten_at);
      return t >= b.start && t < b.end;
    })),
  }));
  const maxTotal = Math.max(1, ...buckets.map((b) => b.counts.total));
  const hoveredBucket = buckets.find((b) => b.key === hovered);

  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatTile label="Fotos enviadas" value={String(totals.total)} />
        <StatTile label="Avaliadas" value={String(reviewed)} hint={totals.pending > 0 ? `${totals.pending} aguardando` : undefined} />
        <StatTile
          label="Aprovação"
          value={approvalPct === null ? "—" : `${approvalPct}%`}
          hint={approvalPct === null ? "nenhuma avaliada" : "das avaliadas"}
        />
        <StatTile label="Atenção / reprovadas" value={`${totals.warning} / ${totals.rejected}`} />
      </div>

      {buckets.length > 0 && (
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-gray-500">
              {period.mode === "week" ? "Refeições por dia" : "Refeições por semana"}
            </p>
            <div className="flex flex-wrap gap-3">
              {SEGMENTS.map((s) => (
                <span key={s.key} className="flex items-center gap-1 text-[11px] text-gray-500">
                  <span className={`h-2.5 w-2.5 rounded-sm ${s.bar}`} />
                  {s.icon}
                  {s.label}
                </span>
              ))}
            </div>
          </div>

          <p className="mb-1 h-4 text-[11px] text-gray-500" aria-live="polite">
            {hoveredBucket
              ? `${hoveredBucket.label}: ${hoveredBucket.counts.total} foto(s) — ${hoveredBucket.counts.approved} aprovada(s), ${hoveredBucket.counts.warning} atenção, ${hoveredBucket.counts.rejected} reprovada(s), ${hoveredBucket.counts.pending} aguardando`
              : ""}
          </p>

          <div className="flex items-end gap-1.5 border-b border-gray-200" style={{ height: CHART_HEIGHT }}>
            {buckets.map((b) => (
              <div
                key={b.key}
                onMouseEnter={() => setHovered(b.key)}
                onMouseLeave={() => setHovered(null)}
                className={`flex h-full flex-1 cursor-default flex-col-reverse items-center rounded-t ${hovered === b.key ? "bg-gray-50" : ""}`}
                title={`${b.label}: ${b.counts.total} foto(s)`}
              >
                {SEGMENTS.map((s, idx) => {
                  const value = b.counts[s.key];
                  if (value === 0) return null;
                  const height = Math.max(4, Math.round((value / maxTotal) * (CHART_HEIGHT - 8)));
                  const isTop = SEGMENTS.slice(idx + 1).every((later) => b.counts[later.key] === 0);
                  return (
                    <div
                      key={s.key}
                      className={`w-full max-w-[28px] ${s.bar} ${isTop ? "rounded-t" : ""}`}
                      style={{ height, marginTop: 2 }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
          <div className="mt-1 flex gap-1.5">
            {buckets.map((b) => (
              <span key={b.key} className="flex-1 text-center text-[10px] text-gray-400">
                {b.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
