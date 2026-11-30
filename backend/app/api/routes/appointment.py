from typing import Annotated, Any

from fastapi import APIRouter, Depends, status

from app.api.deps import get_current_user
from app.schemas.appointment import AppointmentCreate, AppointmentResponse, AppointmentUpdate
from app.services.appointment_service import AppointmentService

router = APIRouter(prefix="/appointments", tags=["appointments"])


@router.get("", response_model=list[AppointmentResponse])
def list_appointments(
    current_user: Annotated[Any, Depends(get_current_user)],
    start: str | None = None,
    end: str | None = None,
):
    """Consultas do usuário (como nutricionista ou paciente), opcionalmente em [start, end)."""
    return AppointmentService.list_appointments(current_user, start, end)


@router.post("", response_model=AppointmentResponse, status_code=status.HTTP_201_CREATED)
def create_appointment(
    payload: AppointmentCreate,
    current_user: Annotated[Any, Depends(get_current_user)],
):
    """Propõe uma consulta num vínculo ativo; a outra parte precisa confirmar."""
    return AppointmentService.create(current_user, payload)


@router.patch("/{appointment_id}", response_model=AppointmentResponse)
def reschedule_appointment(
    appointment_id: int,
    payload: AppointmentUpdate,
    current_user: Annotated[Any, Depends(get_current_user)],
):
    """Remarca/edita; a consulta volta a aguardar a confirmação da outra parte."""
    return AppointmentService.reschedule(current_user, appointment_id, payload)


@router.post("/{appointment_id}/confirm", response_model=AppointmentResponse)
def confirm_appointment(
    appointment_id: int,
    current_user: Annotated[Any, Depends(get_current_user)],
):
    return AppointmentService.respond(current_user, appointment_id, accept=True)


@router.post("/{appointment_id}/decline", response_model=AppointmentResponse)
def decline_appointment(
    appointment_id: int,
    current_user: Annotated[Any, Depends(get_current_user)],
):
    return AppointmentService.respond(current_user, appointment_id, accept=False)


@router.post("/{appointment_id}/cancel", response_model=AppointmentResponse)
def cancel_appointment(
    appointment_id: int,
    current_user: Annotated[Any, Depends(get_current_user)],
):
    return AppointmentService.cancel(current_user, appointment_id)


@router.post("/{appointment_id}/complete", response_model=AppointmentResponse)
def complete_appointment(
    appointment_id: int,
    current_user: Annotated[Any, Depends(get_current_user)],
):
    return AppointmentService.complete(current_user, appointment_id)
