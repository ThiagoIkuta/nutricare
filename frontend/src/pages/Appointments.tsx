import { useEffect, useState } from "react";
import AppHeader from "../components/AppHeader";
import { CalendarCheck, CalendarPlus, Clock, MapPin, Settings2, Video } from "lucide-react";

import { api, getApiErrorMessage } from "../lib/api";
import { useProfile } from "../profile/useProfile";
import BackLink from "../components/BackLink";
import AppointmentForm from "../components/AppointmentForm";
import AvailabilitySettingsModal from "../components/AvailabilitySettingsModal";
import {
  MODE_LABEL,
  STATUS_META,
  appointmentEnd,
  describeAvailability,
  formatAppointmentWhen,
  isUpcoming,
  otherPartyName,
  type Appointment,
  type Availability,
} from "../appointments/types";

type Action = "confirm" | "decline" | "cancel" | "complete";

export default function Appointments() {
  const { profile } = useProfile();
  const role = profile?.profile.role === "nutritionist" ? "nutritionist" : "patient";

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [rescheduling, setRescheduling] = useState<Appointment | null>(null);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [editingAvailability, setEditingAvailability] = useState(false);

  useEffect(() => {
    api
      .get<Appointment[]>("/appointments")
      .then((res) => setAppointments(res.data))
      .catch((err) => setError(getApiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (role !== "nutritionist") return;
    api
      .get<Availability>("/availability/me")
      .then((res) => setAvailability(res.data))
      .catch(() => {});
  }, [role]);

  function upsert(appt: Appointment) {
    setAppointments((prev) => {
      const others = prev.filter((a) => a.id !== appt.id);
      return [...others, appt].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    });
  }

  async function runAction(appt: Appointment, action: Action) {
    setBusyId(appt.id);
    setError(null);
    try {
      const res = await api.post<Appointment>(`/appointments/${appt.id}/${action}`);
      upsert(res.data);
      setConfirmCancelId(null);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  const now = new Date();
  const awaiting = appointments.filter((a) => a.awaiting_my_response && isUpcoming(a, now));
  const upcoming = appointments.filter((a) => isUpcoming(a, now) && !a.awaiting_my_response);
  const history = appointments
    .filter((a) => !isUpcoming(a, now))
    .sort((a, b) => b.starts_at.localeCompare(a.starts_at));

  function renderCard(appt: Appointment) {
    const status = STATUS_META[appt.status];
    const started = new Date(appt.starts_at) <= now;
    const isLink = appt.mode === "online" && appt.location?.startsWith("http");
    const busy = busyId === appt.id;
    return (
      <div key={appt.id} className="rounded-2xl border border-gray-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-semibold capitalize text-gray-900">{formatAppointmentWhen(appt.starts_at)}</p>
            <p className="text-sm text-gray-600">
              {role === "nutritionist" ? "Paciente" : "Nutricionista"}: {otherPartyName(appt, role)}
            </p>
          </div>
          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${status.className}`}>{status.label}</span>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {appt.duration_min} min (até {appointmentEnd(appt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })})
          </span>
          <span className="flex items-center gap-1">
            {appt.mode === "online" ? <Video className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
            {MODE_LABEL[appt.mode]}
            {appt.location && (
              <>
                {" · "}
                {isLink ? (
                  <a href={appt.location} target="_blank" rel="noreferrer" className="text-orange-500 hover:underline">
                    abrir link
                  </a>
                ) : (
                  appt.location
                )}
              </>
            )}
          </span>
        </div>

        {appt.notes && <p className="rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-600">{appt.notes}</p>}

        {appt.status === "pending" && (
          <p className="text-[11px] text-gray-400">
            {appt.requested_by_me ? "Você propôs este horário — aguardando a outra parte." : "Proposta recebida — confirme ou recuse."}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {appt.awaiting_my_response && isUpcoming(appt, now) && (
            <>
              <button onClick={() => runAction(appt, "confirm")} disabled={busy} className="rounded-lg bg-green-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-600 disabled:opacity-60 transition">
                Confirmar
              </button>
              <button onClick={() => runAction(appt, "decline")} disabled={busy} className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-60 transition">
                Recusar
              </button>
            </>
          )}
          {isUpcoming(appt, now) && !started && (
            <button onClick={() => setRescheduling(appt)} disabled={busy} className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 hover:border-orange-300 disabled:opacity-60 transition">
              Remarcar
            </button>
          )}
          {isUpcoming(appt, now) &&
            (confirmCancelId === appt.id ? (
              <>
                <button onClick={() => runAction(appt, "cancel")} disabled={busy} className="rounded-lg bg-red-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-600 disabled:opacity-60 transition">
                  Confirmar cancelamento
                </button>
                <button onClick={() => setConfirmCancelId(null)} className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs text-gray-500 transition">
                  Voltar
                </button>
              </>
            ) : (
              <button onClick={() => setConfirmCancelId(appt.id)} disabled={busy} className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-red-500 hover:border-red-300 disabled:opacity-60 transition">
                Cancelar
              </button>
            ))}
          {role === "nutritionist" && appt.status === "confirmed" && started && (
            <button onClick={() => runAction(appt, "complete")} disabled={busy} className="flex items-center gap-1 rounded-lg bg-blue-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-600 disabled:opacity-60 transition">
              <CalendarCheck className="h-3.5 w-3.5" /> Marcar como realizada
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <AppHeader>
        <div className="mx-auto max-w-4xl flex items-center justify-between gap-4">
          <div>
            <BackLink to="/app" label="Dashboard" />
            <h1 className="mt-0.5 text-xl font-bold text-gray-900">Consultas</h1>
          </div>
          <button
            onClick={() => setCreating(true)}
            className="flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600 transition"
          >
            <CalendarPlus className="h-4 w-4" /> {role === "nutritionist" ? "Marcar consulta" : "Solicitar consulta"}
          </button>
        </div>
      </AppHeader>

      <div className="mx-auto max-w-4xl px-6 py-6 space-y-6">
        {role === "nutritionist" && availability && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-gray-900">
                <Settings2 className="h-4 w-4 text-orange-500" /> Sua disponibilidade
              </p>
              <p className="mt-0.5 text-xs text-gray-500">
                {describeAvailability(availability)} · consultas de {availability.slot_duration_min} min
                {availability.is_default && " (padrão — ainda não configurada)"}
              </p>
              {(availability.office_address || availability.meeting_link) && (
                <p className="mt-0.5 truncate text-xs text-gray-400">
                  {availability.office_address && `Consultório: ${availability.office_address}`}
                  {availability.office_address && availability.meeting_link && " · "}
                  {availability.meeting_link && "Link de chamada definido"}
                </p>
              )}
            </div>
            <button
              onClick={() => setEditingAvailability(true)}
              className="shrink-0 rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-600 hover:border-orange-300 hover:text-orange-500 transition"
            >
              Editar disponibilidade
            </button>
          </div>
        )}

        {error && <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-600">{error}</p>}
        {loading && <p className="text-sm text-gray-400">Carregando consultas...</p>}

        {!loading && (
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: "Aguardando você", value: awaiting.length },
              { label: "Próximas", value: upcoming.length + awaiting.length },
              { label: "Realizadas", value: appointments.filter((a) => a.status === "completed").length },
            ].map((s) => (
              <div key={s.label} className="rounded-xl bg-white px-3 py-2.5 shadow-sm">
                <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">{s.label}</p>
                <p className="mt-0.5 text-xl font-bold text-gray-900">{s.value}</p>
              </div>
            ))}
          </div>
        )}

        {awaiting.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-orange-500">Aguardando sua resposta</h2>
            {awaiting.map(renderCard)}
          </section>
        )}

        {!loading && (
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-400">Próximas consultas</h2>
            {upcoming.length === 0 ? (
              <p className="rounded-2xl bg-white p-6 text-center text-sm text-gray-400 shadow-sm">Nenhuma consulta marcada.</p>
            ) : (
              upcoming.map(renderCard)
            )}
          </section>
        )}

        {history.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-400">Histórico</h2>
            {history.map(renderCard)}
          </section>
        )}
      </div>

      {creating && (
        <AppointmentForm
          viewerRole={role}
          onSaved={(appt) => {
            setCreating(false);
            upsert(appt);
          }}
          onClose={() => setCreating(false)}
        />
      )}
      {editingAvailability && (
        <AvailabilitySettingsModal
          onSaved={(saved) => {
            setAvailability(saved);
            setEditingAvailability(false);
          }}
          onClose={() => setEditingAvailability(false)}
        />
      )}
      {rescheduling && (
        <AppointmentForm
          viewerRole={role}
          appointment={rescheduling}
          onSaved={(appt) => {
            setRescheduling(null);
            upsert(appt);
          }}
          onClose={() => setRescheduling(null)}
        />
      )}
    </main>
  );
}
