export type AppointmentStatus = "pending" | "confirmed" | "declined" | "cancelled" | "completed";
export type AppointmentMode = "in_person" | "online";

export type Appointment = {
  id: number;
  care_link_id: number;
  nutritionist_id: string;
  nutritionist_username: string | null;
  patient_id: string;
  patient_username: string | null;
  requested_by: string;
  requested_by_me: boolean;
  awaiting_my_response: boolean;
  starts_at: string;
  duration_min: number;
  mode: AppointmentMode;
  location: string | null;
  notes: string | null;
  status: AppointmentStatus;
  status_changed_by: string | null;
  created_at: string;
  updated_at: string;
};

export type Availability = {
  nutritionist_id: string;
  weekdays: number[]; // 0 = segunda ... 6 = domingo
  start_time: string; // "HH:MM"
  end_time: string;
  slot_duration_min: number;
  office_address: string | null;
  meeting_link: string | null;
  timezone: string;
  is_default: boolean;
};

export type SlotsResponse = {
  nutritionist_id: string;
  nutritionist_username: string | null;
  weekdays: number[];
  start_time: string;
  end_time: string;
  slot_duration_min: number;
  timezone: string;
  office_address: string | null;
  has_meeting_link: boolean;
  days: { date: string; slots: string[] }[];
};

export const WEEKDAY_SHORT = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export function describeAvailability(a: { weekdays: number[]; start_time: string; end_time: string }): string {
  const days = [...a.weekdays].sort((x, y) => x - y);
  const consecutive = days.every((d, i) => i === 0 || d === days[i - 1] + 1);
  const dayText =
    days.length === 0
      ? "nenhum dia"
      : consecutive && days.length > 2
        ? `${WEEKDAY_SHORT[days[0]]} a ${WEEKDAY_SHORT[days[days.length - 1]]}`
        : days.map((d) => WEEKDAY_SHORT[d]).join(", ");
  return `${dayText}, das ${a.start_time} às ${a.end_time}`;
}

export const STATUS_META: Record<AppointmentStatus, { label: string; className: string }> = {
  pending: { label: "Aguardando confirmação", className: "bg-yellow-50 text-yellow-700 border-yellow-200" },
  confirmed: { label: "Confirmada", className: "bg-green-50 text-green-700 border-green-200" },
  declined: { label: "Recusada", className: "bg-red-50 text-red-700 border-red-200" },
  cancelled: { label: "Cancelada", className: "bg-gray-100 text-gray-500 border-gray-200" },
  completed: { label: "Realizada", className: "bg-blue-50 text-blue-700 border-blue-200" },
};

export const MODE_LABEL: Record<AppointmentMode, string> = { in_person: "Presencial", online: "Online" };

export function appointmentEnd(a: Appointment): Date {
  return new Date(new Date(a.starts_at).getTime() + a.duration_min * 60_000);
}

/** Pendentes ou confirmadas que ainda não terminaram. */
export function isUpcoming(a: Appointment, now = new Date()): boolean {
  return (a.status === "pending" || a.status === "confirmed") && appointmentEnd(a) > now;
}

export function otherPartyName(a: Appointment, viewerRole: "patient" | "nutritionist"): string {
  return (viewerRole === "nutritionist" ? a.patient_username : a.nutritionist_username) ?? "—";
}

export function formatAppointmentWhen(iso: string): string {
  const d = new Date(iso);
  return (
    d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" }) +
    " · " +
    d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
  );
}
