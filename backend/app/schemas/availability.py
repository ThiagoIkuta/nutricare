from pydantic import BaseModel


class AvailabilityUpdate(BaseModel):
    weekdays: list[int]           # 0 = segunda ... 6 = domingo
    start_time: str               # "HH:MM"
    end_time: str                 # "HH:MM"
    slot_duration_min: int
    office_address: str | None = None
    meeting_link: str | None = None


class AvailabilityResponse(BaseModel):
    nutritionist_id: str
    weekdays: list[int]
    start_time: str
    end_time: str
    slot_duration_min: int
    office_address: str | None = None
    meeting_link: str | None = None
    timezone: str
    is_default: bool              # True = nutricionista ainda não configurou


class SlotDay(BaseModel):
    date: str                     # "YYYY-MM-DD" no fuso do nutricionista
    slots: list[str]              # inícios livres, instantes ISO com fuso


class SlotsResponse(BaseModel):
    nutritionist_id: str
    nutritionist_username: str | None = None
    weekdays: list[int]
    start_time: str
    end_time: str
    slot_duration_min: int
    timezone: str
    office_address: str | None = None
    has_meeting_link: bool
    days: list[SlotDay]
