from typing import Annotated, Any

from fastapi import APIRouter, Depends, File, Form, UploadFile, status

from app.api.deps import get_current_user
from app.schemas.meal_log import (
    MealLogCommentCreate,
    MealLogCommentResponse,
    MealLogDetailResponse,
    MealLogReactionRequest,
    MealLogResponse,
    MealLogUpdate,
)
from app.services.meal_log_service import MealLogService

router = APIRouter(prefix="/meal-logs", tags=["meal-logs"])


@router.get("", response_model=list[MealLogResponse])
def list_meal_logs(
    current_user: Annotated[Any, Depends(get_current_user)],
    patient_id: str | None = None,
    start: str | None = None,
    end: str | None = None,
):
    """Fotos de refeição em [start, end) — instantes ISO com fuso. Nutricionista informa patient_id."""
    return MealLogService.list_logs(current_user, patient_id, start, end)


@router.post("", response_model=MealLogResponse, status_code=status.HTTP_201_CREATED)
def create_meal_log(
    current_user: Annotated[Any, Depends(get_current_user)],
    file: UploadFile = File(...),
    meal_type: str = Form(...),
    eaten_at: str = Form(...),
    kcal: str | None = Form(None),
    weight_g: str | None = Form(None),
    notes: str | None = Form(None),
):
    """Paciente envia a foto da refeição com tipo, data/hora e informações opcionais."""
    return MealLogService.create(current_user, file, meal_type, eaten_at, kcal, weight_g, notes)


@router.get("/{log_id}", response_model=MealLogDetailResponse)
def get_meal_log(
    log_id: int,
    current_user: Annotated[Any, Depends(get_current_user)],
):
    return MealLogService.get_detail(current_user, log_id)


@router.patch("/{log_id}", response_model=MealLogResponse)
def update_meal_log(
    log_id: int,
    payload: MealLogUpdate,
    current_user: Annotated[Any, Depends(get_current_user)],
):
    return MealLogService.update(current_user, log_id, payload)


@router.delete("/{log_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_meal_log(
    log_id: int,
    current_user: Annotated[Any, Depends(get_current_user)],
):
    MealLogService.delete(current_user, log_id)


@router.put("/{log_id}/reaction", response_model=MealLogResponse)
def set_meal_log_reaction(
    log_id: int,
    payload: MealLogReactionRequest,
    current_user: Annotated[Any, Depends(get_current_user)],
):
    """Nutricionista avalia: approved (✓ verde), warning (⚠ amarelo), rejected (✗ vermelho) ou null."""
    return MealLogService.set_reaction(current_user, log_id, payload.reaction)


@router.post("/{log_id}/comments", response_model=MealLogCommentResponse, status_code=status.HTTP_201_CREATED)
def add_meal_log_comment(
    log_id: int,
    payload: MealLogCommentCreate,
    current_user: Annotated[Any, Depends(get_current_user)],
):
    return MealLogService.add_comment(current_user, log_id, payload.content)


@router.delete("/{log_id}/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_meal_log_comment(
    log_id: int,
    comment_id: int,
    current_user: Annotated[Any, Depends(get_current_user)],
):
    MealLogService.delete_comment(current_user, log_id, comment_id)
