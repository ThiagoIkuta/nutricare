"""Validações de entrada compartilhadas (diário de refeições e consultas)."""
from datetime import datetime, timezone

from fastapi import HTTPException, status

MAX_TEXT_LENGTH = 2000


def unprocessable(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=detail)


def parse_instant(raw: str | None, field: str) -> str:
    """Valida um instante ISO 8601 com fuso (ex.: o toISOString() do navegador)
    e devolve em UTC."""
    if not raw or not raw.strip():
        raise unprocessable(f"{field} é obrigatório.")
    try:
        parsed = datetime.fromisoformat(raw.strip().replace("Z", "+00:00"))
    except ValueError as exc:
        raise unprocessable(f"{field} inválido.") from exc
    if parsed.tzinfo is None:
        raise unprocessable(f"{field} precisa informar o fuso horário.")
    return parsed.astimezone(timezone.utc).isoformat()


def parse_optional_number(raw: str | None, field: str) -> float | None:
    """Campos numéricos opcionais vindos de multipart: vazio vira None; aceita vírgula."""
    if raw is None or not str(raw).strip():
        return None
    try:
        value = float(str(raw).strip().replace(",", "."))
    except ValueError as exc:
        raise unprocessable(f"{field} precisa ser um número.") from exc
    if value < 0:
        raise unprocessable(f"{field} não pode ser negativo.")
    return value


def clean_text(raw: str | None, field: str, required: bool = False) -> str | None:
    text = (raw or "").strip()
    if not text:
        if required:
            raise unprocessable(f"{field} é obrigatório.")
        return None
    if len(text) > MAX_TEXT_LENGTH:
        raise unprocessable(f"{field} pode ter no máximo {MAX_TEXT_LENGTH} caracteres.")
    return text
