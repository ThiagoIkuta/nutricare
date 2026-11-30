"""Consultas de vínculo e perfil compartilhadas pelos services de diário de
refeições e de consultas."""
from typing import Any

from fastapi import HTTPException, status

from app.core.supabase import supabase_admin


def get_user_id(current_user: Any) -> str:
    user_id = str(getattr(current_user, "id", ""))
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuário autenticado sem ID válido.",
        )
    return user_id


def get_role(user_id: str) -> str | None:
    resp = supabase_admin.table("profiles").select("role").eq("id", user_id).limit(1).execute()
    rows = resp.data or []
    return rows[0].get("role") if rows else None


def active_patient_ids(nutritionist_id: str) -> set[str]:
    resp = (
        supabase_admin.table("care_links")
        .select("patient_id")
        .eq("nutritionist_id", nutritionist_id)
        .eq("status", "active")
        .execute()
    )
    return {r["patient_id"] for r in (resp.data or [])}


def active_nutritionist_ids(patient_id: str) -> set[str]:
    resp = (
        supabase_admin.table("care_links")
        .select("nutritionist_id")
        .eq("patient_id", patient_id)
        .eq("status", "active")
        .execute()
    )
    return {r["nutritionist_id"] for r in (resp.data or [])}


def has_active_link(nutritionist_id: str, patient_id: str) -> bool:
    return patient_id in active_patient_ids(nutritionist_id)


def profiles_by_id(user_ids: list[str] | set[str]) -> dict[str, dict]:
    """{user_id: {"username": ..., "role": ...}} para os ids informados."""
    ids = [i for i in set(user_ids) if i]
    if not ids:
        return {}
    resp = supabase_admin.table("profiles").select("id, username, role").in_("id", ids).execute()
    return {p["id"]: p for p in (resp.data or [])}
