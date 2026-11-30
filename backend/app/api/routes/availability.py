from typing import Annotated, Any

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.schemas.availability import AvailabilityResponse, AvailabilityUpdate, SlotsResponse
from app.services.availability_service import AvailabilityService

router = APIRouter(prefix="/availability", tags=["availability"])


@router.get("/me", response_model=AvailabilityResponse)
def get_my_availability(current_user: Annotated[Any, Depends(get_current_user)]):
    """Disponibilidade do nutricionista logado (o padrão, se ainda não configurou)."""
    return AvailabilityService.get_mine(current_user)


@router.put("/me", response_model=AvailabilityResponse)
def update_my_availability(
    payload: AvailabilityUpdate,
    current_user: Annotated[Any, Depends(get_current_user)],
):
    """Dias e horário de atendimento, duração padrão, endereço do consultório e link da chamada."""
    return AvailabilityService.update_mine(current_user, payload)


@router.get("/slots", response_model=SlotsResponse)
def get_available_slots(
    care_link_id: int,
    start: str,
    end: str,
    current_user: Annotated[Any, Depends(get_current_user)],
):
    """Horários livres do nutricionista do vínculo, por dia, de start a end (YYYY-MM-DD, inclusive)."""
    return AvailabilityService.get_slots(current_user, care_link_id, start, end)
