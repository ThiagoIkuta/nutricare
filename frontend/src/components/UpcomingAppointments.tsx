import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, MapPin, Video } from "lucide-react";

import { api } from "../lib/api";
import {
  MODE_LABEL,
  STATUS_META,
  formatAppointmentWhen,
  isUpcoming,
  otherPartyName,
  type Appointment,
} from "../appointments/types";

const SHOWN = 3;

/** Painel do Dashboard: próximas consultas + quantas esperam resposta do usuário. */
export default function UpcomingAppointments({ viewerRole }: { viewerRole: "patient" | "nutritionist" }) {
  const [appointments, setAppointments] = useState<Appointment[] | null>(null);

  useEffect(() => {
    api
      .get<Appointment[]>("/appointments", { params: { start: new Date(Date.now() - 24 * 3600_000).toISOString() } })
      .then((res) => setAppointments(res.data))
      .catch(() => setAppointments([]));
  }, []);

  if (appointments === null) return null;

  const upcoming = appointments.filter((a) => isUpcoming(a));
  const awaiting = upcoming.filter((a) => a.awaiting_my_response).length;

  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
          <CalendarDays className="h-4 w-4 text-orange-500" /> Próximas consultas
        </h2>
        <Link to="/app/consultas" className="text-xs font-medium text-orange-500 hover:text-orange-600">
          Ver todas →
        </Link>
      </div>

      {awaiting > 0 && (
        <Link to="/app/consultas" className="mb-3 block rounded-xl bg-yellow-50 px-3 py-2 text-xs font-medium text-yellow-700 hover:bg-yellow-100">
          {awaiting === 1 ? "1 consulta aguarda sua confirmação" : `${awaiting} consultas aguardam sua confirmação`}
        </Link>
      )}

      {upcoming.length === 0 ? (
        <p className="text-sm text-gray-400">
          Nenhuma consulta marcada.{" "}
          <Link to="/app/consultas" className="font-medium text-orange-500">
            {viewerRole === "nutritionist" ? "Marcar consulta" : "Solicitar consulta"}
          </Link>
        </p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {upcoming.slice(0, SHOWN).map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="text-sm font-medium capitalize text-gray-800">{formatAppointmentWhen(a.starts_at)}</p>
                <p className="flex items-center gap-1 truncate text-xs text-gray-400">
                  {otherPartyName(a, viewerRole)} ·{" "}
                  {a.mode === "online" ? <Video className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}
                  {MODE_LABEL[a.mode]}
                </p>
              </div>
              <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_META[a.status].className}`}>
                {STATUS_META[a.status].label}
              </span>
            </li>
          ))}
        </ul>
      )}
      {upcoming.length > SHOWN && <p className="mt-1 text-xs text-gray-400">+ {upcoming.length - SHOWN} outras</p>}
    </section>
  );
}
