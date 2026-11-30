import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { api, getApiErrorMessage } from "../lib/api";
import { WEEKDAY_SHORT, describeAvailability, type SlotsResponse } from "../appointments/types";

type Props = {
  careLinkId: number;
  selectedSlot: string | null;
  onSelect: (slotIso: string | null) => void;
  /** Avisa o pai quando as regras do nutricionista chegam (duração, endereço...). */
  onInfo?: (info: SlotsResponse) => void;
};

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

/** Calendário mensal com os dias e horários livres do nutricionista do vínculo. */
export default function AvailabilityCalendar({ careLinkId, selectedSlot, onSelect, onInfo }: Props) {
  const today = new Date();
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  // Resultado guardado com a chave da busca (vínculo + mês): enquanto não bate,
  // está carregando — sem setState síncrono dentro do efeito.
  const requestKey = `${careLinkId}|${ymd(month)}`;
  const [result, setResult] = useState<{ key: string; data: SlotsResponse | null; error: string | null } | null>(null);
  const loading = result?.key !== requestKey;
  const data = !loading ? result?.data ?? null : null;

  useEffect(() => {
    const key = requestKey;
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    const start = first < today ? today : first;
    api
      .get<SlotsResponse>("/availability/slots", {
        params: { care_link_id: careLinkId, start: ymd(start), end: ymd(last) },
      })
      .then((res) => {
        setResult({ key, data: res.data, error: null });
        onInfo?.(res.data);
      })
      .catch((err) => setResult({ key, data: null, error: getApiErrorMessage(err) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refaz a busca só quando vínculo ou mês mudam
  }, [requestKey]);

  const slotsByDay = new Map((data?.days ?? []).map((d) => [d.date, d.slots]));
  const firstWeekday = (month.getDay() + 6) % 7; // segunda = 0
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1)),
  ];
  const isCurrentMonth = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth();
  const daySlots = selectedDay ? slotsByDay.get(selectedDay) ?? [] : [];

  function changeMonth(delta: number) {
    setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));
    setSelectedDay(null);
    onSelect(null);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => changeMonth(-1)}
          disabled={isCurrentMonth}
          className="rounded-lg p-1.5 text-gray-500 hover:text-orange-500 disabled:opacity-30"
          title="Mês anterior"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-sm font-semibold capitalize text-gray-800">
          {month.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
        </span>
        <button type="button" onClick={() => changeMonth(1)} className="rounded-lg p-1.5 text-gray-500 hover:text-orange-500" title="Próximo mês">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAY_SHORT.map((d) => (
          <span key={d} className="text-[10px] font-semibold uppercase text-gray-400">{d}</span>
        ))}
        {cells.map((cell, idx) => {
          if (!cell) return <span key={`empty-${idx}`} />;
          const key = ymd(cell);
          const available = slotsByDay.has(key);
          const selected = key === selectedDay;
          return (
            <button
              key={key}
              type="button"
              disabled={!available}
              onClick={() => {
                setSelectedDay(key);
                onSelect(null);
              }}
              title={available ? `${slotsByDay.get(key)!.length} horário(s) livre(s)` : "Sem horários livres"}
              className={`h-9 rounded-lg text-sm transition ${
                selected
                  ? "bg-orange-500 font-semibold text-white"
                  : available
                    ? "bg-orange-50 font-semibold text-orange-700 hover:bg-orange-100"
                    : "text-gray-300 cursor-not-allowed"
              }`}
            >
              {cell.getDate()}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-3 text-[11px] text-gray-400">
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-orange-100" /> Disponível</span>
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-gray-100" /> Indisponível</span>
      </div>

      {loading && <p className="text-xs text-gray-400">Carregando horários...</p>}
      {result?.error && !loading && <p className="text-xs text-red-500">{result.error}</p>}
      {data && (
        <p className="text-[11px] text-gray-400">
          Atendimento: {describeAvailability(data)} · consultas de {data.slot_duration_min} min
        </p>
      )}
      {data && data.days.length === 0 && (
        <p className="rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-500">Nenhum horário livre neste mês. Tente o próximo.</p>
      )}

      {selectedDay && (
        <div>
          <p className="mb-2 text-xs font-medium capitalize text-gray-600">
            {new Date(`${selectedDay}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })}
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {daySlots.map((slot) => (
              <button
                key={slot}
                type="button"
                onClick={() => onSelect(slot)}
                className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                  slot === selectedSlot ? "border-orange-500 bg-orange-500 text-white" : "border-gray-200 text-gray-700 hover:border-orange-300"
                }`}
              >
                {formatTime(slot)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
