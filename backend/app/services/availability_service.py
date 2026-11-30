from datetime import date, datetime, time, timedelta, timezone
from typing import Any
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status

from app.core.supabase import supabase_admin
from app.schemas.availability import AvailabilityUpdate
from app.services.link_utils import get_role, get_user_id, profiles_by_id
from app.services.validation import clean_text, unprocessable

DEFAULT_AVAILABILITY = {
    "weekdays": [0, 1, 2, 3, 4],      # segunda a sexta
    "start_time": "09:00",
    "end_time": "18:00",
    "slot_duration_min": 50,
    "office_address": None,
    "meeting_link": None,
    "timezone": "America/Sao_Paulo",
}
MAX_SLOT_RANGE_DAYS = 62
OPEN_STATUSES = ("pending", "confirmed")


# ── regras puras (testadas em tests/test_availability_rules.py) ────────────

def parse_hhmm(raw: str, field: str) -> time:
    try:
        hours, minutes = (int(p) for p in raw.strip().split(":"))
        return time(hours, minutes)
    except (ValueError, AttributeError) as exc:
        raise unprocessable(f"{field} deve estar no formato HH:MM.") from exc


def validate_availability(payload: AvailabilityUpdate) -> dict:
    weekdays = sorted(set(payload.weekdays))
    if not weekdays:
        raise unprocessable("Escolha pelo menos um dia de atendimento.")
    if any(d < 0 or d > 6 for d in weekdays):
        raise unprocessable("Dias da semana devem ir de 0 (segunda) a 6 (domingo).")
    start = parse_hhmm(payload.start_time, "O horário de início")
    end = parse_hhmm(payload.end_time, "O horário de término")
    if not 10 <= payload.slot_duration_min <= 240:
        raise unprocessable("A duração das consultas deve ficar entre 10 e 240 minutos.")
    window = datetime.combine(date.min, end) - datetime.combine(date.min, start)
    if window < timedelta(minutes=payload.slot_duration_min):
        raise unprocessable("O horário de término precisa vir depois do início, com espaço para pelo menos uma consulta.")
    return {
        "weekdays": weekdays,
        "start_time": start.strftime("%H:%M"),
        "end_time": end.strftime("%H:%M"),
        "slot_duration_min": payload.slot_duration_min,
        "office_address": clean_text(payload.office_address, "O endereço"),
        "meeting_link": clean_text(payload.meeting_link, "O link da chamada"),
    }


def _overlaps(start: datetime, end: datetime, busy: list[tuple[datetime, datetime]]) -> bool:
    return any(start < b_end and b_start < end for b_start, b_end in busy)


def compute_slots(
    settings: dict,
    first_day: date,
    last_day: date,
    busy: list[tuple[datetime, datetime]],
    now: datetime,
) -> dict[str, list[datetime]]:
    """Inícios livres por dia (chave "YYYY-MM-DD" no fuso do nutricionista), de
    first_day a last_day inclusive. Um horário é livre se cai num dia de
    atendimento, cabe inteiro na janela, é futuro e não se sobrepõe a `busy`."""
    tz = ZoneInfo(settings["timezone"])
    duration = timedelta(minutes=settings["slot_duration_min"])
    start_t = parse_hhmm(settings["start_time"], "start_time")
    end_t = parse_hhmm(settings["end_time"], "end_time")
    weekdays = set(settings["weekdays"])

    result: dict[str, list[datetime]] = {}
    day = first_day
    while day <= last_day:
        if day.weekday() in weekdays:
            slot = datetime.combine(day, start_t, tz)
            window_end = datetime.combine(day, end_t, tz)
            free: list[datetime] = []
            while slot + duration <= window_end:
                if slot > now and not _overlaps(slot, slot + duration, busy):
                    free.append(slot)
                slot += duration
            if free:
                result[day.isoformat()] = free
        day += timedelta(days=1)
    return result


def is_free_slot(settings: dict, starts_at: datetime, busy: list[tuple[datetime, datetime]], now: datetime) -> bool:
    local_day = starts_at.astimezone(ZoneInfo(settings["timezone"])).date()
    slots = compute_slots(settings, local_day, local_day, busy, now).get(local_day.isoformat(), [])
    return any(s == starts_at for s in slots)


# ── acesso ao banco ────────────────────────────────────────────────────────

class AvailabilityService:
    @staticmethod
    def get_settings(nutritionist_id: str) -> dict:
        resp = (
            supabase_admin.table("nutritionist_availability")
            .select("*")
            .eq("nutritionist_id", nutritionist_id)
            .limit(1)
            .execute()
        )
        rows = resp.data or []
        if rows:
            return {**DEFAULT_AVAILABILITY, **rows[0], "is_default": False}
        return {**DEFAULT_AVAILABILITY, "nutritionist_id": nutritionist_id, "is_default": True}

    @staticmethod
    def busy_intervals(nutritionist_id: str, start: datetime, end: datetime, exclude_id: int | None = None) -> list[tuple[datetime, datetime]]:
        """Consultas pendentes/confirmadas do nutricionista que tocam [start, end)."""
        resp = (
            supabase_admin.table("appointments")
            .select("id, starts_at, duration_min")
            .eq("nutritionist_id", nutritionist_id)
            .in_("status", list(OPEN_STATUSES))
            .gte("starts_at", (start - timedelta(hours=8)).isoformat())
            .lt("starts_at", end.isoformat())
            .execute()
        )
        busy = []
        for row in resp.data or []:
            if exclude_id is not None and row["id"] == exclude_id:
                continue
            s = datetime.fromisoformat(row["starts_at"].replace("Z", "+00:00"))
            busy.append((s, s + timedelta(minutes=row["duration_min"])))
        return busy

    @staticmethod
    def get_mine(current_user: Any) -> dict:
        user_id = get_user_id(current_user)
        if get_role(user_id) != "nutritionist":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Apenas nutricionistas têm disponibilidade.")
        return AvailabilityService.get_settings(user_id)

    @staticmethod
    def update_mine(current_user: Any, payload: AvailabilityUpdate) -> dict:
        user_id = get_user_id(current_user)
        if get_role(user_id) != "nutritionist":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Apenas nutricionistas têm disponibilidade.")
        data = validate_availability(payload)
        supabase_admin.table("nutritionist_availability").upsert(
            {**data, "nutritionist_id": user_id, "updated_at": datetime.now(timezone.utc).isoformat()},
            on_conflict="nutritionist_id",
        ).execute()
        return AvailabilityService.get_settings(user_id)

    @staticmethod
    def get_slots(current_user: Any, care_link_id: int, start: str, end: str) -> dict:
        user_id = get_user_id(current_user)
        link_resp = supabase_admin.table("care_links").select("*").eq("id", care_link_id).limit(1).execute()
        links = link_resp.data or []
        if not links or user_id not in (links[0]["nutritionist_id"], links[0]["patient_id"]):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vínculo não encontrado.")
        nutritionist_id = links[0]["nutritionist_id"]

        try:
            first_day, last_day = date.fromisoformat(start), date.fromisoformat(end)
        except ValueError as exc:
            raise unprocessable("start e end devem estar no formato YYYY-MM-DD.") from exc
        if last_day < first_day or (last_day - first_day).days > MAX_SLOT_RANGE_DAYS:
            raise unprocessable(f"Período inválido (máximo de {MAX_SLOT_RANGE_DAYS} dias).")

        settings = AvailabilityService.get_settings(nutritionist_id)
        tz = ZoneInfo(settings["timezone"])
        range_start = datetime.combine(first_day, time.min, tz)
        range_end = datetime.combine(last_day + timedelta(days=1), time.min, tz)
        busy = AvailabilityService.busy_intervals(nutritionist_id, range_start, range_end)
        slots = compute_slots(settings, first_day, last_day, busy, datetime.now(timezone.utc))

        return {
            "nutritionist_id": nutritionist_id,
            "nutritionist_username": profiles_by_id([nutritionist_id]).get(nutritionist_id, {}).get("username"),
            "weekdays": settings["weekdays"],
            "start_time": settings["start_time"],
            "end_time": settings["end_time"],
            "slot_duration_min": settings["slot_duration_min"],
            "timezone": settings["timezone"],
            "office_address": settings.get("office_address"),
            "has_meeting_link": bool(settings.get("meeting_link")),
            "days": [{"date": d, "slots": [s.isoformat() for s in free]} for d, free in sorted(slots.items())],
        }
