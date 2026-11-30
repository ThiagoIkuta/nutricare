import { useEffect, useState } from "react";
import AppHeader from "../components/AppHeader";
import { useSearchParams } from "react-router-dom";
import { Camera, ChevronLeft, ChevronRight, ImageOff, MessageCircle } from "lucide-react";

import { api, getApiErrorMessage } from "../lib/api";
import { useAuth } from "../auth/useAuth";
import { useProfile } from "../profile/useProfile";
import BackLink from "../components/BackLink";
import MealLogForm from "../components/MealLogForm";
import MealLogDetailModal, { ReactionBadge } from "../components/MealLogDetailModal";
import MealLogSummary from "../components/MealLogSummary";
import { dayHeading, dayKey, periodFor, periodLabel, shiftPeriod, type Period, type PeriodMode } from "../meal-logs/period";
import type { MealLog } from "../meal-logs/types";
import type { CareLink } from "../diet/types";

const MODES: { mode: PeriodMode; label: string }[] = [
  { mode: "day", label: "Dia" },
  { mode: "week", label: "Semana" },
  { mode: "month", label: "Mês" },
];

export default function MealLogs() {
  const { session } = useAuth();
  const { profile } = useProfile();
  const role = profile?.profile.role === "nutritionist" ? "nutritionist" : "patient";
  const [searchParams, setSearchParams] = useSearchParams();

  const [period, setPeriod] = useState<Period>(() => periodFor("week", new Date()));
  const [patients, setPatients] = useState<CareLink[]>([]);
  const patientId = role === "nutritionist" ? searchParams.get("paciente") : null;

  // Resultado guardado junto com a "chave" da busca que o gerou: enquanto a
  // chave atual não bate, estamos carregando (sem setState dentro do efeito).
  const requestKey = `${patientId ?? "me"}|${period.start.toISOString()}|${period.end.toISOString()}`;
  const [result, setResult] = useState<{ key: string; logs: MealLog[]; error: string | null } | null>(null);
  const loading = result?.key !== requestKey;
  const logs = !loading && result ? result.logs : [];

  const [uploading, setUploading] = useState(false);
  const openLogId = searchParams.get("log") ? Number(searchParams.get("log")) : null;

  useEffect(() => {
    if (role !== "nutritionist") return;
    api
      .get<CareLink[]>("/care/links")
      .then((res) => {
        const active = res.data.filter((l) => l.status === "active");
        setPatients(active);
        if (!searchParams.get("paciente") && active.length > 0) {
          setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            next.set("paciente", active[0].patient_id);
            return next;
          }, { replace: true });
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- carrega a lista uma vez por papel
  }, [role]);

  useEffect(() => {
    if (role === "nutritionist" && !patientId) return;
    const key = requestKey;
    api
      .get<MealLog[]>("/meal-logs", {
        params: {
          patient_id: patientId ?? undefined,
          start: period.start.toISOString(),
          end: period.end.toISOString(),
        },
      })
      .then((res) => setResult({ key, logs: res.data, error: null }))
      .catch((err) => setResult({ key, logs: [], error: getApiErrorMessage(err) }));
  }, [requestKey, role, patientId, period]);

  function setParam(name: string, value: string | null) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(name, value);
      else next.delete(name);
      return next;
    });
  }

  function upsertLog(log: MealLog) {
    setResult((prev) => {
      if (!prev) return prev;
      const inPeriod = new Date(log.eaten_at) >= period.start && new Date(log.eaten_at) < period.end;
      const others = prev.logs.filter((l) => l.id !== log.id);
      const logs = inPeriod ? [log, ...others] : others;
      logs.sort((a, b) => b.eaten_at.localeCompare(a.eaten_at));
      return { ...prev, logs };
    });
  }

  function removeLog(logId: number) {
    setResult((prev) => (prev ? { ...prev, logs: prev.logs.filter((l) => l.id !== logId) } : prev));
    setParam("log", null);
  }

  const groups = new Map<string, MealLog[]>();
  for (const log of logs) {
    const key = dayKey(log.eaten_at);
    groups.set(key, [...(groups.get(key) ?? []), log]);
  }

  const selectedPatient = patients.find((p) => p.patient_id === patientId);

  return (
    <main className="min-h-screen bg-gray-50">
      <AppHeader>
        <div className="mx-auto max-w-4xl flex items-center justify-between gap-4">
          <div>
            <BackLink to="/app" label="Dashboard" />
            <h1 className="mt-0.5 text-xl font-bold text-gray-900">Diário de refeições</h1>
          </div>
          {role === "patient" && (
            <button
              onClick={() => setUploading(true)}
              className="flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600 transition"
            >
              <Camera className="h-4 w-4" /> Enviar foto
            </button>
          )}
        </div>
      </AppHeader>

      <div className="mx-auto max-w-4xl px-6 py-6 space-y-4">
        {role === "nutritionist" && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 shadow-sm">
            <label className="text-sm font-medium text-gray-700">Paciente</label>
            {patients.length === 0 ? (
              <p className="text-sm text-gray-400">Nenhum paciente com vínculo ativo.</p>
            ) : (
              <select
                value={patientId ?? ""}
                onChange={(e) => setParam("paciente", e.target.value)}
                className="h-10 min-w-[200px] rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-orange-400"
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.patient_id}>{p.patient_username ?? "Paciente"}</option>
                ))}
              </select>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1 rounded-xl bg-white p-1 shadow-sm">
            {MODES.map((m) => (
              <button
                key={m.mode}
                onClick={() => setPeriod(periodFor(m.mode, period.start))}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  period.mode === m.mode ? "bg-orange-500 text-white" : "text-gray-500 hover:text-gray-800"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setPeriod(shiftPeriod(period, -1))} className="rounded-lg bg-white p-1.5 shadow-sm text-gray-500 hover:text-orange-500" title="Período anterior">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[170px] text-center text-sm font-medium capitalize text-gray-700">{periodLabel(period)}</span>
            <button onClick={() => setPeriod(shiftPeriod(period, 1))} className="rounded-lg bg-white p-1.5 shadow-sm text-gray-500 hover:text-orange-500" title="Próximo período">
              <ChevronRight className="h-4 w-4" />
            </button>
            <button onClick={() => setPeriod(periodFor(period.mode, new Date()))} className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium shadow-sm text-gray-500 hover:text-orange-500">
              Hoje
            </button>
          </div>
        </div>

        {result?.error && !loading && <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-600">{result.error}</p>}

        {(role === "patient" || patientId) && (
          <>
            {loading ? (
              <p className="text-sm text-gray-400">Carregando refeições...</p>
            ) : (
              <MealLogSummary logs={logs} period={period} />
            )}

            {!loading && logs.length === 0 && (
              <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
                <Camera className="mx-auto mb-3 h-10 w-10 text-gray-200" />
                <p className="text-sm text-gray-400">
                  {role === "patient"
                    ? "Nenhuma foto neste período. Envie a foto da sua próxima refeição!"
                    : `${selectedPatient?.patient_username ?? "O paciente"} não enviou fotos neste período.`}
                </p>
              </div>
            )}

            {[...groups.entries()].map(([key, dayLogs]) => (
              <section key={key}>
                <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">{dayHeading(key)}</h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {dayLogs.map((log) => (
                    <button
                      key={log.id}
                      onClick={() => setParam("log", String(log.id))}
                      className="overflow-hidden rounded-2xl border border-gray-200 bg-white text-left transition hover:border-orange-300 hover:shadow-md"
                    >
                      <div className="h-36 w-full bg-gray-100">
                        {log.photo_url ? (
                          <img src={log.photo_url} alt={log.meal_type} className="h-full w-full object-cover" loading="lazy" />
                        ) : (
                          <div className="flex h-full items-center justify-center text-gray-300"><ImageOff className="h-8 w-8" /></div>
                        )}
                      </div>
                      <div className="space-y-1.5 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-gray-900">{log.meal_type}</p>
                          <span className="shrink-0 text-xs text-gray-400">
                            {new Date(log.eaten_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <ReactionBadge reaction={log.reaction} />
                          <span className="flex items-center gap-1 text-xs text-gray-400">
                            {log.kcal != null && <span className="mr-1">{log.kcal} kcal</span>}
                            <MessageCircle className="h-3.5 w-3.5" /> {log.comment_count}
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </>
        )}
      </div>

      {uploading && (
        <MealLogForm
          onCreated={(log) => {
            setUploading(false);
            upsertLog(log);
          }}
          onClose={() => setUploading(false)}
        />
      )}
      {openLogId && (
        <MealLogDetailModal
          key={openLogId}
          logId={openLogId}
          viewerId={session?.user.id}
          viewerRole={role}
          onChanged={upsertLog}
          onDeleted={removeLog}
          onClose={() => setParam("log", null)}
        />
      )}
    </main>
  );
}
