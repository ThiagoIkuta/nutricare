import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, UploadFile, status

from app.core.supabase import supabase_admin
from app.schemas.meal_log import VALID_REACTIONS, MealLogUpdate
from app.services.image_utils import read_and_validate_image
from app.services.link_utils import (
    active_nutritionist_ids,
    get_role,
    get_user_id,
    has_active_link,
    profiles_by_id,
)
from app.services.notification_service import NotificationService
from app.services.validation import clean_text as _clean_text
from app.services.validation import parse_instant as _parse_instant
from app.services.validation import parse_optional_number as _parse_optional_number
from app.services.validation import unprocessable as _unprocessable

MEAL_PHOTOS_BUCKET = "meal-photos"
MAX_MEAL_PHOTO_SIZE = 5 * 1024 * 1024  # 5MB, matches the bucket's file_size_limit
SIGNED_URL_TTL_SECONDS = 600

REACTION_LABEL = {"approved": "aprovou", "warning": "fez um alerta sobre", "rejected": "reprovou"}


def _validate_reaction(reaction: str | None) -> str | None:
    if reaction is None:
        return None
    if reaction not in VALID_REACTIONS:
        raise _unprocessable(f"Avaliação inválida. Use: {', '.join(sorted(VALID_REACTIONS))}.")
    return reaction


class MealLogService:
    # ── helpers ────────────────────────────────────────────────────────────
    @staticmethod
    def _get_log_for_viewer(log_id: int, user_id: str) -> tuple[dict, str]:
        """Retorna (log, papel do usuário). O dono (paciente) e nutricionistas com
        vínculo ativo podem ver; para qualquer outro, a foto "não existe" (404)."""
        resp = supabase_admin.table("meal_logs").select("*").eq("id", log_id).limit(1).execute()
        rows = resp.data or []
        if rows:
            log = rows[0]
            if log["patient_id"] == user_id:
                return log, "patient"
            if get_role(user_id) == "nutritionist" and has_active_link(user_id, log["patient_id"]):
                return log, "nutritionist"
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Registro de refeição não encontrado.")

    @staticmethod
    def _enrich(logs: list[dict]) -> list[dict]:
        if not logs:
            return []
        paths = [log["photo_path"] for log in logs if log.get("photo_path")]
        signed: dict[str, str] = {}
        if paths:
            results = supabase_admin.storage.from_(MEAL_PHOTOS_BUCKET).create_signed_urls(
                paths, SIGNED_URL_TTL_SECONDS
            )
            for r in results:
                if not r.get("error") and r.get("path"):
                    signed[r["path"]] = r.get("signedURL") or r.get("signedUrl")

        counts: dict[int, int] = {}
        comments_resp = (
            supabase_admin.table("meal_log_comments")
            .select("meal_log_id")
            .in_("meal_log_id", [log["id"] for log in logs])
            .execute()
        )
        for row in comments_resp.data or []:
            counts[row["meal_log_id"]] = counts.get(row["meal_log_id"], 0) + 1

        names = profiles_by_id({log["patient_id"] for log in logs})
        return [
            {
                **log,
                "photo_url": signed.get(log["photo_path"]),
                "comment_count": counts.get(log["id"], 0),
                "patient_username": names.get(log["patient_id"], {}).get("username"),
            }
            for log in logs
        ]

    @staticmethod
    def _notify_patient_nutritionists(patient_id: str, title: str, body: str, log_id: int) -> None:
        for nutri_id in active_nutritionist_ids(patient_id):
            NotificationService.notify_safe(nutri_id, "meal_log", title, body, log_id)

    # ── endpoints ──────────────────────────────────────────────────────────
    @staticmethod
    def create(
        current_user: Any,
        file: UploadFile,
        meal_type: str | None,
        eaten_at: str | None,
        kcal: str | None,
        weight_g: str | None,
        notes: str | None,
    ) -> dict:
        user_id = get_user_id(current_user)
        if get_role(user_id) != "patient":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Apenas pacientes podem enviar fotos de refeição.",
            )

        row_data = {
            "patient_id": user_id,
            "meal_type": _clean_text(meal_type, "O tipo de refeição", required=True),
            "eaten_at": _parse_instant(eaten_at, "A data/hora da refeição"),
            "kcal": _parse_optional_number(kcal, "Calorias"),
            "weight_g": _parse_optional_number(weight_g, "Peso"),
            "notes": _clean_text(notes, "Observações"),
        }

        content_type, file_bytes, ext = read_and_validate_image(file, MAX_MEAL_PHOTO_SIZE)
        path = f"{user_id}/{uuid.uuid4()}.{ext}"
        try:
            supabase_admin.storage.from_(MEAL_PHOTOS_BUCKET).upload(
                path, file_bytes, {"content-type": content_type}
            )
        except Exception as exc:
            detail = getattr(exc, "message", None) or str(exc)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Falha ao enviar a foto: {detail}",
            ) from exc

        try:
            resp = supabase_admin.table("meal_logs").insert({**row_data, "photo_path": path}).execute()
            rows = resp.data or []
            if not rows:
                raise RuntimeError("insert returned no rows")
        except Exception as exc:
            # Don't leak an orphaned object into Storage if the DB write failed.
            supabase_admin.storage.from_(MEAL_PHOTOS_BUCKET).remove([path])
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Falha ao registrar a refeição.",
            ) from exc

        log = MealLogService._enrich(rows)[0]
        MealLogService._notify_patient_nutritionists(
            user_id,
            "Nova foto de refeição",
            f"{log.get('patient_username') or 'Seu paciente'} enviou: {log['meal_type']}.",
            log["id"],
        )
        return log

    @staticmethod
    def list_logs(current_user: Any, patient_id: str | None, start: str | None, end: str | None) -> list[dict]:
        user_id = get_user_id(current_user)
        if get_role(user_id) == "nutritionist":
            if not patient_id:
                raise _unprocessable("patient_id é obrigatório para nutricionistas.")
            if not has_active_link(user_id, patient_id):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Você não tem vínculo ativo com este paciente.",
                )
            target = patient_id
        else:
            target = user_id

        query = supabase_admin.table("meal_logs").select("*").eq("patient_id", target)
        if start:
            query = query.gte("eaten_at", _parse_instant(start, "start"))
        if end:
            query = query.lt("eaten_at", _parse_instant(end, "end"))
        resp = query.order("eaten_at", desc=True).execute()
        return MealLogService._enrich(resp.data or [])

    @staticmethod
    def get_detail(current_user: Any, log_id: int) -> dict:
        user_id = get_user_id(current_user)
        log, _role = MealLogService._get_log_for_viewer(log_id, user_id)
        detail = MealLogService._enrich([log])[0]

        comments_resp = (
            supabase_admin.table("meal_log_comments")
            .select("*")
            .eq("meal_log_id", log_id)
            .order("created_at")
            .execute()
        )
        comments = comments_resp.data or []
        authors = profiles_by_id({c["author_id"] for c in comments})
        detail["comments"] = [
            {
                **c,
                "author_username": authors.get(c["author_id"], {}).get("username"),
                "author_role": authors.get(c["author_id"], {}).get("role"),
            }
            for c in comments
        ]
        return detail

    @staticmethod
    def update(current_user: Any, log_id: int, payload: MealLogUpdate) -> dict:
        user_id = get_user_id(current_user)
        log, role = MealLogService._get_log_for_viewer(log_id, user_id)
        if role != "patient":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Só o paciente pode editar o registro da refeição.",
            )

        fields = payload.model_fields_set
        update_data: dict[str, Any] = {}
        if "meal_type" in fields:
            update_data["meal_type"] = _clean_text(payload.meal_type, "O tipo de refeição", required=True)
        if "eaten_at" in fields:
            update_data["eaten_at"] = _parse_instant(payload.eaten_at, "A data/hora da refeição")
        for name, label in (("kcal", "Calorias"), ("weight_g", "Peso")):
            if name in fields:
                value = getattr(payload, name)
                if value is not None and value < 0:
                    raise _unprocessable(f"{label} não pode ser negativo.")
                update_data[name] = value
        if "notes" in fields:
            update_data["notes"] = _clean_text(payload.notes, "Observações")

        if update_data:
            update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
            resp = supabase_admin.table("meal_logs").update(update_data).eq("id", log_id).execute()
            log = (resp.data or [log])[0]
        return MealLogService._enrich([log])[0]

    @staticmethod
    def delete(current_user: Any, log_id: int) -> None:
        user_id = get_user_id(current_user)
        log, role = MealLogService._get_log_for_viewer(log_id, user_id)
        if role != "patient":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Só o paciente pode excluir o registro da refeição.",
            )
        supabase_admin.table("meal_logs").delete().eq("id", log_id).execute()  # comments cascade
        try:
            supabase_admin.storage.from_(MEAL_PHOTOS_BUCKET).remove([log["photo_path"]])
        except Exception:
            pass

    @staticmethod
    def set_reaction(current_user: Any, log_id: int, reaction: str | None) -> dict:
        user_id = get_user_id(current_user)
        log, role = MealLogService._get_log_for_viewer(log_id, user_id)
        if role != "nutritionist":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Só o nutricionista pode avaliar a refeição.",
            )
        reaction = _validate_reaction(reaction)
        now = datetime.now(timezone.utc).isoformat()
        resp = (
            supabase_admin.table("meal_logs")
            .update({
                "reaction": reaction,
                "reacted_by": user_id if reaction else None,
                "reacted_at": now if reaction else None,
                "updated_at": now,
            })
            .eq("id", log_id)
            .execute()
        )
        updated = (resp.data or [log])[0]
        if reaction:
            nutri_name = profiles_by_id([user_id]).get(user_id, {}).get("username") or "Seu nutricionista"
            NotificationService.notify_safe(
                log["patient_id"],
                "meal_log",
                "Sua refeição foi avaliada",
                f"{nutri_name} {REACTION_LABEL[reaction]} seu registro: {log['meal_type']}.",
                log_id,
            )
        return MealLogService._enrich([updated])[0]

    @staticmethod
    def add_comment(current_user: Any, log_id: int, content: str) -> dict:
        user_id = get_user_id(current_user)
        log, role = MealLogService._get_log_for_viewer(log_id, user_id)
        text = _clean_text(content, "O comentário", required=True)

        resp = (
            supabase_admin.table("meal_log_comments")
            .insert({"meal_log_id": log_id, "author_id": user_id, "content": text})
            .execute()
        )
        rows = resp.data or []
        if not rows:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Falha ao salvar o comentário.",
            )
        author = profiles_by_id([user_id]).get(user_id, {})
        comment = {**rows[0], "author_username": author.get("username"), "author_role": author.get("role")}

        preview = text if len(text) <= 80 else text[:77] + "..."
        if role == "nutritionist":
            NotificationService.notify_safe(
                log["patient_id"], "meal_log",
                f"Comentário sobre sua refeição ({log['meal_type']})",
                f"{author.get('username') or 'Seu nutricionista'}: {preview}", log_id,
            )
        else:
            MealLogService._notify_patient_nutritionists(
                user_id, f"Resposta sobre a refeição ({log['meal_type']})",
                f"{author.get('username') or 'Seu paciente'}: {preview}", log_id,
            )
        return comment

    @staticmethod
    def delete_comment(current_user: Any, log_id: int, comment_id: int) -> None:
        user_id = get_user_id(current_user)
        MealLogService._get_log_for_viewer(log_id, user_id)
        resp = (
            supabase_admin.table("meal_log_comments")
            .select("author_id")
            .eq("id", comment_id)
            .eq("meal_log_id", log_id)
            .limit(1)
            .execute()
        )
        rows = resp.data or []
        if not rows:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comentário não encontrado.")
        if rows[0]["author_id"] != user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Você só pode excluir os próprios comentários.",
            )
        supabase_admin.table("meal_log_comments").delete().eq("id", comment_id).execute()
