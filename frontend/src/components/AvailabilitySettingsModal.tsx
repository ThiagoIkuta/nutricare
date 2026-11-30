import { useEffect, useState } from "react";
import { X } from "lucide-react";

import { api, getApiErrorMessage } from "../lib/api";
import { WEEKDAY_SHORT, type Availability } from "../appointments/types";

const DURATIONS = [20, 30, 40, 45, 50, 60, 75, 90, 120];

const inputClass =
  "w-full h-10 px-3 rounded-xl border border-gray-300 bg-white text-sm outline-none focus:ring-2 focus:ring-orange-400";

/** Nutricionista configura dias/horário de atendimento, duração padrão, endereço e link. */
export default function AvailabilitySettingsModal({
  onSaved,
  onClose,
}: {
  onSaved: (availability: Availability) => void;
  onClose: () => void;
}) {
  const [loaded, setLoaded] = useState<Availability | null>(null);
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("18:00");
  const [duration, setDuration] = useState(50);
  const [address, setAddress] = useState("");
  const [link, setLink] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<Availability>("/availability/me")
      .then((res) => {
        const a = res.data;
        setLoaded(a);
        setWeekdays(a.weekdays);
        setStartTime(a.start_time);
        setEndTime(a.end_time);
        setDuration(a.slot_duration_min);
        setAddress(a.office_address ?? "");
        setLink(a.meeting_link ?? "");
      })
      .catch((err) => setError(getApiErrorMessage(err)));
  }, []);

  function toggleDay(day: number) {
    setWeekdays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (weekdays.length === 0) {
      setError("Escolha pelo menos um dia de atendimento.");
      return;
    }
    if (startTime >= endTime) {
      setError("O horário de término precisa vir depois do início.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await api.put<Availability>("/availability/me", {
        weekdays,
        start_time: startTime,
        end_time: endTime,
        slot_duration_min: duration,
        office_address: address.trim() || null,
        meeting_link: link.trim() || null,
      });
      onSaved(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-8" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-full overflow-y-auto rounded-2xl bg-white shadow-lg"
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-gray-100 bg-white px-5 py-4">
          <h2 className="text-sm font-semibold text-gray-900">Minha disponibilidade</h2>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600 transition">
            <X className="h-5 w-5" />
          </button>
        </div>

        {!loaded && !error && <p className="px-5 py-6 text-sm text-gray-400">Carregando...</p>}

        {loaded && (
          <div className="space-y-4 px-5 py-4">
            {loaded.is_default && (
              <p className="rounded-xl bg-yellow-50 px-3 py-2 text-xs text-yellow-700">
                Você ainda não configurou sua agenda. Os pacientes estão vendo o padrão: segunda a sexta, das 09:00 às 18:00.
              </p>
            )}

            <div>
              <p className="mb-2 text-xs font-medium text-gray-600">Dias de atendimento</p>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAY_SHORT.map((label, day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={`h-9 w-11 rounded-lg border text-xs font-semibold transition ${
                      weekdays.includes(day) ? "border-orange-500 bg-orange-500 text-white" : "border-gray-200 text-gray-500 hover:border-orange-300"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Início</label>
                <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Término</label>
                <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Duração</label>
                <select value={duration} onChange={(e) => setDuration(Number(e.target.value))} className={inputClass}>
                  {[...new Set([...DURATIONS, duration])].sort((a, b) => a - b).map((d) => (
                    <option key={d} value={d}>{d} min</option>
                  ))}
                </select>
              </div>
            </div>
            <p className="-mt-2 text-[11px] text-gray-400">
              Os horários oferecidos aos pacientes são divididos em blocos dessa duração dentro do período escolhido.
            </p>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Endereço do consultório (consultas presenciais)</label>
              <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Rua, número, sala, cidade" className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Link da chamada (consultas online)</label>
              <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://meet.google.com/..." className={inputClass} />
            </div>
          </div>
        )}

        <div className="px-5 pb-5">
          {error && <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-600">{error}</p>}
          {loaded && (
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-orange-500 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60 transition"
            >
              {saving ? "Salvando..." : "Salvar disponibilidade"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
