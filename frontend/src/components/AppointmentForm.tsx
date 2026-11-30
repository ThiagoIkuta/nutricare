import { useEffect, useState } from "react";
import { MapPin, Video, X } from "lucide-react";

import { api, getApiErrorMessage } from "../lib/api";
import { toLocalInputValue } from "../meal-logs/period";
import AvailabilityCalendar from "./AvailabilityCalendar";
import { MODE_LABEL, type Appointment, type AppointmentMode, type Availability, type SlotsResponse } from "../appointments/types";
import type { CareLink } from "../diet/types";

type Props = {
  viewerRole: "patient" | "nutritionist";
  /** Presente = remarcar esta consulta; ausente = propor uma nova. */
  appointment?: Appointment;
  onSaved: (appointment: Appointment) => void;
  onClose: () => void;
};

const DURATIONS = [20, 30, 40, 45, 50, 60, 75, 90, 120];

const inputClass =
  "w-full h-10 px-3 rounded-xl border border-gray-300 bg-white text-sm outline-none focus:ring-2 focus:ring-orange-400";

function defaultStart(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return toLocalInputValue(d);
}

function locationFor(settings: Availability | null, mode: AppointmentMode): string {
  if (!settings) return "";
  return (mode === "in_person" ? settings.office_address : settings.meeting_link) ?? "";
}

/**
 * Paciente: escolhe nutricionista, modalidade e um horário livre no calendário —
 * duração, endereço e link vêm das configurações do nutricionista.
 * Nutricionista: escolhe paciente, data/hora livre, duração e local (pré-preenchidos
 * com a própria disponibilidade).
 */
export default function AppointmentForm({ viewerRole, appointment, onSaved, onClose }: Props) {
  const editing = !!appointment;
  const isNutri = viewerRole === "nutritionist";

  const [links, setLinks] = useState<CareLink[]>([]);
  const [careLinkId, setCareLinkId] = useState(appointment ? String(appointment.care_link_id) : "");
  const [mode, setMode] = useState<AppointmentMode>(appointment?.mode ?? "in_person");
  const [notes, setNotes] = useState(appointment?.notes ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Paciente
  const [slot, setSlot] = useState<string | null>(null);
  const [slotInfo, setSlotInfo] = useState<SlotsResponse | null>(null);

  // Nutricionista
  const [mySettings, setMySettings] = useState<Availability | null>(null);
  const [startsAt, setStartsAt] = useState(appointment ? toLocalInputValue(new Date(appointment.starts_at)) : defaultStart());
  const [duration, setDuration] = useState(appointment?.duration_min ?? 50);
  const [location, setLocation] = useState(appointment?.location ?? "");
  const [locationTouched, setLocationTouched] = useState(!!appointment?.location);

  useEffect(() => {
    if (!editing) {
      api
        .get<CareLink[]>("/care/links")
        .then((res) => {
          const active = res.data.filter((l) => l.status === "active");
          setLinks(active);
          if (active.length === 1) setCareLinkId(String(active[0].id));
        })
        .catch((err) => setError(getApiErrorMessage(err)));
    }
    if (isNutri) {
      api
        .get<Availability>("/availability/me")
        .then((res) => {
          setMySettings(res.data);
          if (!appointment) {
            setDuration(res.data.slot_duration_min);
            setLocation(locationFor(res.data, "in_person"));
          }
        })
        .catch(() => {});
    }
  }, [editing, isNutri, appointment]);

  function changeMode(next: AppointmentMode) {
    setMode(next);
    // Troca o local padrão junto, a menos que o nutricionista tenha digitado um próprio.
    if (isNutri && !locationTouched) setLocation(locationFor(mySettings, next));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!careLinkId) {
      setError(isNutri ? "Escolha o paciente." : "Escolha o nutricionista.");
      return;
    }
    let body: Record<string, unknown>;
    if (isNutri) {
      if (!startsAt) {
        setError("Informe a data e o horário.");
        return;
      }
      body = {
        starts_at: new Date(startsAt).toISOString(),
        mode,
        duration_min: duration,
        location: location.trim() || null,
        notes: notes.trim() || null,
      };
    } else {
      if (!slot) {
        setError("Escolha um dia e um horário livre no calendário.");
        return;
      }
      body = { starts_at: slot, mode, notes: notes.trim() || null };
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = editing
        ? await api.patch<Appointment>(`/appointments/${appointment.id}`, body)
        : await api.post<Appointment>("/appointments", { ...body, care_link_id: Number(careLinkId) });
      onSaved(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const title = editing ? "Remarcar consulta" : isNutri ? "Marcar consulta" : "Solicitar consulta";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-8" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-full overflow-y-auto rounded-2xl bg-white shadow-lg"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-white px-5 py-4">
          <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600 transition">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          {!editing && (
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">{isNutri ? "Paciente *" : "Nutricionista *"}</label>
              {links.length === 0 ? (
                <p className="text-sm text-gray-400">Nenhum vínculo ativo.</p>
              ) : (
                <select
                  value={careLinkId}
                  onChange={(e) => {
                    setCareLinkId(e.target.value);
                    setSlot(null);
                  }}
                  className={inputClass}
                >
                  <option value="">Selecione...</option>
                  {links.map((l) => (
                    <option key={l.id} value={l.id}>
                      {(isNutri ? l.patient_username : l.nutritionist_username) ?? "—"}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div>
            <p className="mb-1 text-xs font-medium text-gray-600">Modalidade</p>
            <div className="flex gap-2">
              {(Object.keys(MODE_LABEL) as AppointmentMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => changeMode(m)}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-sm font-medium transition ${
                    mode === m ? "border-orange-500 bg-orange-500 text-white" : "border-gray-200 text-gray-600 hover:border-orange-300"
                  }`}
                >
                  {m === "online" ? <Video className="h-4 w-4" /> : <MapPin className="h-4 w-4" />}
                  {MODE_LABEL[m]}
                </button>
              ))}
            </div>
          </div>

          {!isNutri && careLinkId && (
            <>
              <AvailabilityCalendar careLinkId={Number(careLinkId)} selectedSlot={slot} onSelect={setSlot} onInfo={setSlotInfo} />
              {slotInfo && (
                <div className="rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-600 space-y-0.5">
                  <p>Duração: {slotInfo.slot_duration_min} min (definida pelo nutricionista)</p>
                  {mode === "in_person" ? (
                    <p>Local: {slotInfo.office_address ?? "o nutricionista informará o endereço"}</p>
                  ) : (
                    <p>{slotInfo.has_meeting_link ? "O link da chamada já foi definido pelo nutricionista." : "O nutricionista enviará o link da chamada."}</p>
                  )}
                </div>
              )}
            </>
          )}

          {isNutri && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <label className="mb-1 block text-xs font-medium text-gray-600">Data e horário *</label>
                  <input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className={inputClass} />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="mb-1 block text-xs font-medium text-gray-600">Duração</label>
                  <select value={duration} onChange={(e) => setDuration(Number(e.target.value))} className={inputClass}>
                    {[...new Set([...DURATIONS, duration])].sort((a, b) => a - b).map((d) => (
                      <option key={d} value={d}>{d} min</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">{mode === "online" ? "Link da chamada" : "Endereço do consultório"}</label>
                <input
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    setLocationTouched(true);
                  }}
                  placeholder={mode === "online" ? "https://meet.google.com/..." : "Rua, número, sala"}
                  className={inputClass}
                />
                <p className="mt-1 text-[11px] text-gray-400">
                  Preenchido com o padrão da sua disponibilidade; você pode ajustar só para esta consulta.
                </p>
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Observações</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder={isNutri ? "Ex.: trazer exames recentes" : "Ex.: motivo da consulta"}
              className="w-full px-3 py-2 rounded-xl border border-gray-300 bg-white text-sm outline-none focus:ring-2 focus:ring-orange-400"
            />
          </div>

          <p className="text-[11px] text-gray-400">
            {editing
              ? "O novo horário precisará ser confirmado pela outra parte."
              : isNutri
                ? "O paciente receberá uma notificação para confirmar."
                : "O nutricionista receberá uma notificação para aceitar ou recusar."}
          </p>

          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-orange-500 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60 transition"
          >
            {submitting ? "Enviando..." : editing ? "Propor novo horário" : title}
          </button>
        </div>
      </form>
    </div>
  );
}
