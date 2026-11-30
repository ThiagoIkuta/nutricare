// Períodos do diário de refeições, sempre no fuso do navegador. Os limites são
// enviados ao backend como instantes ISO (toISOString), então "hoje" é o dia
// local do usuário, não o dia em UTC.

export type PeriodMode = "day" | "week" | "month";

export type Period = { mode: PeriodMode; start: Date; end: Date }; // [start, end)

function startOfDay(d: Date): Date {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function addDays(d: Date, days: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/** Semana começando na segunda-feira, como no resto do app. */
function startOfWeek(d: Date): Date {
  const day = startOfDay(d);
  return addDays(day, -((day.getDay() + 6) % 7));
}

export function periodFor(mode: PeriodMode, anchor: Date): Period {
  if (mode === "day") {
    const start = startOfDay(anchor);
    return { mode, start, end: addDays(start, 1) };
  }
  if (mode === "week") {
    const start = startOfWeek(anchor);
    return { mode, start, end: addDays(start, 7) };
  }
  const start = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  return { mode, start, end: new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1) };
}

export function shiftPeriod(period: Period, direction: -1 | 1): Period {
  if (period.mode === "day") return periodFor("day", addDays(period.start, direction));
  if (period.mode === "week") return periodFor("week", addDays(period.start, 7 * direction));
  return periodFor("month", new Date(period.start.getFullYear(), period.start.getMonth() + direction, 1));
}

export function periodLabel(period: Period): string {
  const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) => d.toLocaleDateString("pt-BR", opts);
  if (period.mode === "day") return fmt(period.start, { weekday: "long", day: "2-digit", month: "long" });
  if (period.mode === "week") {
    const last = addDays(period.end, -1);
    return `${fmt(period.start, { day: "2-digit", month: "short" })} – ${fmt(last, { day: "2-digit", month: "short" })}`;
  }
  return fmt(period.start, { month: "long", year: "numeric" });
}

export type Bucket = { key: string; label: string; start: Date; end: Date };

/** Colunas do gráfico de progresso: dias da semana, ou semanas do mês. */
export function bucketsFor(period: Period): Bucket[] {
  if (period.mode === "week") {
    const labels = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
    return labels.map((label, i) => {
      const start = addDays(period.start, i);
      return { key: start.toISOString(), label, start, end: addDays(start, 1) };
    });
  }
  if (period.mode === "month") {
    const buckets: Bucket[] = [];
    let cursor = new Date(period.start);
    while (cursor < period.end) {
      const weekEnd = addDays(startOfWeek(cursor), 7);
      const end = weekEnd < period.end ? weekEnd : period.end;
      const last = addDays(end, -1);
      buckets.push({ key: cursor.toISOString(), label: `${cursor.getDate()}–${last.getDate()}`, start: cursor, end });
      cursor = end;
    }
    return buckets;
  }
  return [];
}

export function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function dayHeading(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
}

/** Valor para <input type="datetime-local"> no fuso do navegador. */
export function toLocalInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
