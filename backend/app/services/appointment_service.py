from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import HTTPException, status

from app.core.supabase import supabase_admin
from app.schemas.appointment import VALID_MODES, AppointmentCreate, AppointmentUpdate
from app.services.availability_service import AvailabilityService, is_free_slot
from app.services.link_utils import get_user_id, profiles_by_id
from app.services.validation import clean_text as _clean_text
from app.services.validation import parse_instant as _parse_instant
from app.services.notification_service import NotificationService

OPEN_STATUSES = {"pending", "confirmed"}
MODE_LABEL = {"in_person": "presencial", "online": "online"}


class TransitionError(Exception):
    def __init__(self, status_code: int, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


def next_status(appt: dict, user_id: str, user_role: str, action: str, now: datetime) -> str:
    """Novo status de uma consulta para a ação pedida, ou TransitionError.

    - confirm/decline: só consultas pendentes, e só pela parte que NÃO propôs.
    - cancel: qualquer participante, enquanto pendente ou confirmada.
    - complete: só o nutricionista, consulta confirmada e já iniciada.
    - reschedule: qualquer participante, enquanto pendente ou confirmada → volta a pendente.
    """
    current = appt["status"]
    if action in ("confirm", "decline"):
        if current != "pending":
            raise TransitionError(422, "Só consultas pendentes podem ser confirmadas ou recusadas.")
        if appt["requested_by"] == user_id:
            raise TransitionError(403, "Quem propôs a consulta não pode confirmá-la; aguarde a outra parte.")
        return "confirmed" if action == "confirm" else "declined"
    if action in ("cancel", "reschedule"):
        if current not in OPEN_STATUSES:
            raise TransitionError(422, "Esta consulta não está mais em aberto.")
        return "cancelled" if action == "cancel" else "pending"
    if action == "complete":
        if user_role != "nutritionist":
            raise TransitionError(403, "Só o nutricionista pode marcar a consulta como realizada.")
        if current != "confirmed":
            raise TransitionError(422, "Só consultas confirmadas podem ser marcadas como realizadas.")
        starts_at = datetime.fromisoformat(appt["starts_at"].replace("Z", "+00:00"))
        if starts_at > now:
            raise TransitionError(422, "A consulta ainda não aconteceu.")
        return "completed"
    raise TransitionError(422, "Ação inválida.")


def default_location(settings: dict, mode: str) -> str | None:
    """Endereço do consultório (presencial) ou link da chamada (online) do nutricionista."""
    return settings.get("office_address") if mode == "in_person" else settings.get("meeting_link")


def _resolve_schedule(
    role: str,
    nutritionist_id: str,
    starts_at_raw: str,
    mode: str,
    duration_min: int | None,
    location: str | None,
    location_given: bool,
    current: dict | None = None,
) -> dict:
    """Valida horário/modalidade e decide duração e local segundo o papel.

    - Paciente: só escolhe horário e modalidade. O horário precisa ser um dos
      livres na disponibilidade do nutricionista; duração e local vêm das
      configurações dele.
    - Nutricionista: pode marcar fora da disponibilidade e ajustar duração e
      local, mas não pode sobrepor outra consulta aberta.
    """
    if mode not in VALID_MODES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Modalidade inválida. Use in_person ou online.",
        )
    if role == "patient" and (duration_min is not None or location_given):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Só o nutricionista define a duração, o endereço e o link da consulta.",
        )

    now = datetime.now(timezone.utc)
    starts_at = datetime.fromisoformat(_parse_instant(starts_at_raw, "A data/hora da consulta"))
    if starts_at < now - timedelta(minutes=1):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="A consulta precisa ser marcada para uma data futura.",
        )

    settings = AvailabilityService.get_settings(nutritionist_id)
    exclude_id = current["id"] if current else None

    if role == "patient":
        duration = settings["slot_duration_min"]
        busy = AvailabilityService.busy_intervals(
            nutritionist_id, starts_at - timedelta(days=1), starts_at + timedelta(days=1), exclude_id
        )
        if not is_free_slot(settings, starts_at, busy, now):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Este horário não está disponível. Escolha um dos horários livres do calendário.",
            )
        if current and current["mode"] == mode and current.get("location"):
            final_location = current["location"]  # mantém o local que o nutricionista ajustou
        else:
            final_location = default_location(settings, mode)
    else:
        if duration_min is not None:
            duration = duration_min
        elif current:
            duration = current["duration_min"]
        else:
            duration = settings["slot_duration_min"]
        if not 5 <= duration <= 480:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="A duração deve ficar entre 5 e 480 minutos.",
            )
        end = starts_at + timedelta(minutes=duration)
        busy = AvailabilityService.busy_intervals(nutritionist_id, starts_at, end, exclude_id)
        if any(starts_at < b_end and b_start < end for b_start, b_end in busy):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Este horário se sobrepõe a outra consulta já marcada.",
            )
        if location_given:
            final_location = _clean_text(location, "O local")
        elif current and current["mode"] == mode and current.get("location"):
            final_location = current["location"]
        else:
            final_location = default_location(settings, mode)

    return {
        "starts_at": starts_at.astimezone(timezone.utc).isoformat(),
        "duration_min": duration,
        "mode": mode,
        "location": final_location,
    }


def _format_when(iso: str) -> str:
    # Notificações são lidas no fuso do Brasil; o frontend mostra no fuso do navegador.
    brt = datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(timezone(timedelta(hours=-3)))
    return brt.strftime("%d/%m às %H:%M")


class AppointmentService:
    @staticmethod
    def _get_for_participant(appt_id: int, user_id: str) -> tuple[dict, str]:
        resp = supabase_admin.table("appointments").select("*").eq("id", appt_id).limit(1).execute()
        rows = resp.data or []
        if rows:
            appt = rows[0]
            if appt["nutritionist_id"] == user_id:
                return appt, "nutritionist"
            if appt["patient_id"] == user_id:
                return appt, "patient"
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consulta não encontrada.")

    @staticmethod
    def _enrich(appts: list[dict], user_id: str) -> list[dict]:
        names = profiles_by_id({a["nutritionist_id"] for a in appts} | {a["patient_id"] for a in appts})
        return [
            {
                **a,
                "nutritionist_username": names.get(a["nutritionist_id"], {}).get("username"),
                "patient_username": names.get(a["patient_id"], {}).get("username"),
                "requested_by_me": a["requested_by"] == user_id,
                "awaiting_my_response": a["status"] == "pending" and a["requested_by"] != user_id,
            }
            for a in appts
        ]

    @staticmethod
    def _notify_other(appt: dict, actor_id: str, title: str, body: str) -> None:
        other = appt["patient_id"] if actor_id == appt["nutritionist_id"] else appt["nutritionist_id"]
        NotificationService.notify_safe(other, "appointment", title, body, appt["id"])

    @staticmethod
    def _actor_name(user_id: str) -> str:
        return profiles_by_id([user_id]).get(user_id, {}).get("username") or "Alguém"

    @staticmethod
    def list_appointments(current_user: Any, start: str | None, end: str | None) -> list[dict]:
        user_id = get_user_id(current_user)
        query = (
            supabase_admin.table("appointments")
            .select("*")
            .or_(f"nutritionist_id.eq.{user_id},patient_id.eq.{user_id}")
        )
        if start:
            query = query.gte("starts_at", _parse_instant(start, "start"))
        if end:
            query = query.lt("starts_at", _parse_instant(end, "end"))
        resp = query.order("starts_at").execute()
        return AppointmentService._enrich(resp.data or [], user_id)

    @staticmethod
    def create(current_user: Any, payload: AppointmentCreate) -> dict:
        user_id = get_user_id(current_user)
        link_resp = (
            supabase_admin.table("care_links").select("*").eq("id", payload.care_link_id).limit(1).execute()
        )
        links = link_resp.data or []
        if not links or user_id not in (links[0]["nutritionist_id"], links[0]["patient_id"]):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vínculo não encontrado.")
        link = links[0]
        if link["status"] != "active":
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Só é possível marcar consultas com um vínculo ativo.",
            )

        role = "nutritionist" if user_id == link["nutritionist_id"] else "patient"
        schedule = _resolve_schedule(
            role,
            link["nutritionist_id"],
            payload.starts_at,
            payload.mode,
            payload.duration_min,
            payload.location,
            "location" in payload.model_fields_set,
        )
        resp = (
            supabase_admin.table("appointments")
            .insert({
                **schedule,
                "care_link_id": link["id"],
                "nutritionist_id": link["nutritionist_id"],
                "patient_id": link["patient_id"],
                "requested_by": user_id,
                "notes": _clean_text(payload.notes, "As observações"),
                "status": "pending",
                "status_changed_by": user_id,
            })
            .execute()
        )
        rows = resp.data or []
        if not rows:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Falha ao marcar a consulta.",
            )
        appt = rows[0]
        AppointmentService._notify_other(
            appt, user_id, "Nova consulta proposta",
            f"{AppointmentService._actor_name(user_id)} propôs uma consulta {MODE_LABEL[appt['mode']]} "
            f"em {_format_when(appt['starts_at'])}. Confirme ou recuse.",
        )
        return AppointmentService._enrich([appt], user_id)[0]

    @staticmethod
    def _apply(appt_id: int, user_id: str, action: str, extra: dict | None = None) -> dict:
        """Valida a ação (next_status) e grava o novo status; devolve a consulta atualizada."""
        appt, role = AppointmentService._get_for_participant(appt_id, user_id)
        try:
            new_status = next_status(appt, user_id, role, action, datetime.now(timezone.utc))
        except TransitionError as exc:
            raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

        update = {
            **(extra or {}),
            "status": new_status,
            "status_changed_by": user_id,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        # Guard on the status we read, so two simultaneous answers can't both win.
        resp = (
            supabase_admin.table("appointments")
            .update(update)
            .eq("id", appt_id)
            .eq("status", appt["status"])
            .execute()
        )
        rows = resp.data or []
        if not rows:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A consulta foi alterada por outra pessoa. Atualize a página.",
            )
        return rows[0]

    @staticmethod
    def respond(current_user: Any, appt_id: int, accept: bool) -> dict:
        user_id = get_user_id(current_user)
        appt = AppointmentService._apply(appt_id, user_id, "confirm" if accept else "decline")
        verb = "confirmou" if accept else "recusou"
        AppointmentService._notify_other(
            appt, user_id, "Consulta confirmada" if accept else "Consulta recusada",
            f"{AppointmentService._actor_name(user_id)} {verb} a consulta de {_format_when(appt['starts_at'])}.",
        )
        return AppointmentService._enrich([appt], user_id)[0]

    @staticmethod
    def cancel(current_user: Any, appt_id: int) -> dict:
        user_id = get_user_id(current_user)
        appt = AppointmentService._apply(appt_id, user_id, "cancel")
        AppointmentService._notify_other(
            appt, user_id, "Consulta cancelada",
            f"{AppointmentService._actor_name(user_id)} cancelou a consulta de {_format_when(appt['starts_at'])}.",
        )
        return AppointmentService._enrich([appt], user_id)[0]

    @staticmethod
    def complete(current_user: Any, appt_id: int) -> dict:
        user_id = get_user_id(current_user)
        appt = AppointmentService._apply(appt_id, user_id, "complete")
        return AppointmentService._enrich([appt], user_id)[0]

    @staticmethod
    def reschedule(current_user: Any, appt_id: int, payload: AppointmentUpdate) -> dict:
        user_id = get_user_id(current_user)
        current, role = AppointmentService._get_for_participant(appt_id, user_id)

        fields = payload.model_fields_set
        schedule = _resolve_schedule(
            role,
            current["nutritionist_id"],
            payload.starts_at if payload.starts_at else current["starts_at"],
            payload.mode if payload.mode is not None else current["mode"],
            payload.duration_min,
            payload.location,
            "location" in fields,
            current,
        )
        extra: dict[str, Any] = {
            **schedule,
            "requested_by": user_id,  # quem remarcou passa a aguardar a confirmação do outro
        }
        if "notes" in fields:
            extra["notes"] = _clean_text(payload.notes, "As observações")

        appt = AppointmentService._apply(appt_id, user_id, "reschedule", extra)
        AppointmentService._notify_other(
            appt, user_id, "Consulta remarcada",
            f"{AppointmentService._actor_name(user_id)} propôs um novo horário: "
            f"{_format_when(appt['starts_at'])}. Confirme ou recuse.",
        )
        return AppointmentService._enrich([appt], user_id)[0]
