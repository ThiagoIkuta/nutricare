from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import pytest
from fastapi import HTTPException

from app.schemas.availability import AvailabilityUpdate
from app.services.appointment_service import default_location
from app.services.availability_service import (
    DEFAULT_AVAILABILITY,
    compute_slots,
    is_free_slot,
    validate_availability,
)

SP = ZoneInfo("America/Sao_Paulo")
MONDAY = date(2026, 12, 7)            # segunda-feira
NOW = datetime(2026, 12, 1, 12, 0, tzinfo=timezone.utc)


def settings(**overrides):
    return {**DEFAULT_AVAILABILITY, **overrides}


def test_default_is_monday_to_friday_9_to_18():
    assert DEFAULT_AVAILABILITY["weekdays"] == [0, 1, 2, 3, 4]
    assert (DEFAULT_AVAILABILITY["start_time"], DEFAULT_AVAILABILITY["end_time"]) == ("09:00", "18:00")


def test_default_week_has_slots_only_on_weekdays():
    slots = compute_slots(settings(), MONDAY, MONDAY + timedelta(days=6), [], NOW)
    days = sorted(slots)
    assert days == [(MONDAY + timedelta(days=i)).isoformat() for i in range(5)]  # seg–sex


def test_slots_fit_inside_window_in_nutritionist_timezone():
    day = compute_slots(settings(slot_duration_min=60), MONDAY, MONDAY, [], NOW)[MONDAY.isoformat()]
    local = [s.astimezone(SP).strftime("%H:%M") for s in day]
    assert local[0] == "09:00" and local[-1] == "17:00" and len(local) == 9


def test_slot_that_does_not_fit_until_end_is_dropped():
    day = compute_slots(settings(slot_duration_min=50), MONDAY, MONDAY, [], NOW)[MONDAY.isoformat()]
    last = day[-1].astimezone(SP)
    assert (last + timedelta(minutes=50)).time() <= datetime.strptime("18:00", "%H:%M").time()


def test_busy_appointment_removes_overlapping_slots():
    start = datetime(2026, 12, 7, 10, 0, tzinfo=SP)
    busy = [(start, start + timedelta(minutes=60))]
    day = compute_slots(settings(slot_duration_min=60), MONDAY, MONDAY, busy, NOW)[MONDAY.isoformat()]
    local = [s.astimezone(SP).strftime("%H:%M") for s in day]
    assert "10:00" not in local and "09:00" in local and "11:00" in local


def test_past_slots_are_not_offered():
    now = datetime(2026, 12, 7, 12, 30, tzinfo=SP)
    day = compute_slots(settings(slot_duration_min=60), MONDAY, MONDAY, [], now)[MONDAY.isoformat()]
    assert all(s > now for s in day)
    assert day[0].astimezone(SP).strftime("%H:%M") == "13:00"


def test_custom_weekdays():
    slots = compute_slots(settings(weekdays=[5]), MONDAY, MONDAY + timedelta(days=6), [], NOW)
    assert list(slots) == [(MONDAY + timedelta(days=5)).isoformat()]  # só sábado


def test_is_free_slot():
    s = settings(slot_duration_min=60)
    assert is_free_slot(s, datetime(2026, 12, 7, 9, 0, tzinfo=SP), [], NOW)
    assert not is_free_slot(s, datetime(2026, 12, 7, 9, 30, tzinfo=SP), [], NOW)   # fora da grade
    assert not is_free_slot(s, datetime(2026, 12, 6, 9, 0, tzinfo=SP), [], NOW)    # domingo
    assert not is_free_slot(s, datetime(2026, 12, 7, 18, 0, tzinfo=SP), [], NOW)   # depois do fim
    busy = [(datetime(2026, 12, 7, 9, 0, tzinfo=SP), datetime(2026, 12, 7, 10, 0, tzinfo=SP))]
    assert not is_free_slot(s, datetime(2026, 12, 7, 9, 0, tzinfo=SP), busy, NOW)  # ocupado


def payload(**overrides):
    base = {"weekdays": [0, 2, 4], "start_time": "08:00", "end_time": "12:00", "slot_duration_min": 60}
    return AvailabilityUpdate(**{**base, **overrides})


def test_validate_availability_normalizes():
    data = validate_availability(payload(weekdays=[4, 0, 0, 2], start_time="8:00", office_address="  Rua A  "))
    assert data["weekdays"] == [0, 2, 4]
    assert data["start_time"] == "08:00"
    assert data["office_address"] == "Rua A"


@pytest.mark.parametrize("overrides", [
    {"weekdays": []},
    {"weekdays": [7]},
    {"start_time": "8h"},
    {"start_time": "12:00", "end_time": "08:00"},
    {"start_time": "08:00", "end_time": "08:30"},   # não cabe uma consulta de 60 min
    {"slot_duration_min": 5},
])
def test_validate_availability_rejects(overrides):
    with pytest.raises(HTTPException):
        validate_availability(payload(**overrides))


def test_default_location_by_mode():
    s = settings(office_address="Rua A, 10", meeting_link="https://meet/x")
    assert default_location(s, "in_person") == "Rua A, 10"
    assert default_location(s, "online") == "https://meet/x"
