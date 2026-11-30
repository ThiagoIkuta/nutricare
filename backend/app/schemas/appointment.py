from pydantic import BaseModel

VALID_MODES = {"in_person", "online"}


class AppointmentCreate(BaseModel):
    care_link_id: int
    starts_at: str              # instante ISO com fuso (toISOString do navegador)
    mode: str = "in_person"
    notes: str | None = None
    # Só o nutricionista envia: sem eles, valem a duração padrão e o endereço/link
    # das configurações de disponibilidade dele.
    duration_min: int | None = None
    location: str | None = None


class AppointmentUpdate(BaseModel):
    """Remarcar/editar. Qualquer alteração volta a consulta para "pending",
    aguardando a confirmação da outra parte."""
    starts_at: str | None = None
    duration_min: int | None = None
    mode: str | None = None
    location: str | None = None
    notes: str | None = None


class AppointmentResponse(BaseModel):
    id: int
    care_link_id: int
    nutritionist_id: str
    nutritionist_username: str | None = None
    patient_id: str
    patient_username: str | None = None
    requested_by: str
    requested_by_me: bool
    awaiting_my_response: bool
    starts_at: str
    duration_min: int
    mode: str
    location: str | None = None
    notes: str | None = None
    status: str
    status_changed_by: str | None = None
    created_at: str
    updated_at: str
