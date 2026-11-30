from datetime import datetime, timedelta, timezone

import pytest

from app.services.appointment_service import TransitionError, next_status

NOW = datetime(2026, 11, 30, 12, 0, tzinfo=timezone.utc)
NUTRI, PATIENT = "nutri-1", "patient-1"


def appt(status="pending", requested_by=NUTRI, starts_at=NOW + timedelta(days=1)):
    return {"status": status, "requested_by": requested_by, "starts_at": starts_at.isoformat()}


def test_other_party_can_confirm_or_decline_pending():
    assert next_status(appt(), PATIENT, "patient", "confirm", NOW) == "confirmed"
    assert next_status(appt(), PATIENT, "patient", "decline", NOW) == "declined"
    # Pedido do paciente é respondido pelo nutricionista
    assert next_status(appt(requested_by=PATIENT), NUTRI, "nutritionist", "confirm", NOW) == "confirmed"


def test_requester_cannot_confirm_own_proposal():
    with pytest.raises(TransitionError) as exc:
        next_status(appt(), NUTRI, "nutritionist", "confirm", NOW)
    assert exc.value.status_code == 403


def test_cannot_confirm_when_not_pending():
    for status in ("confirmed", "declined", "cancelled", "completed"):
        with pytest.raises(TransitionError):
            next_status(appt(status=status), PATIENT, "patient", "confirm", NOW)


def test_either_party_cancels_open_appointment():
    assert next_status(appt(), NUTRI, "nutritionist", "cancel", NOW) == "cancelled"
    assert next_status(appt(status="confirmed"), PATIENT, "patient", "cancel", NOW) == "cancelled"


def test_cannot_cancel_closed_appointment():
    for status in ("declined", "cancelled", "completed"):
        with pytest.raises(TransitionError):
            next_status(appt(status=status), NUTRI, "nutritionist", "cancel", NOW)


def test_reschedule_goes_back_to_pending():
    assert next_status(appt(status="confirmed"), PATIENT, "patient", "reschedule", NOW) == "pending"
    with pytest.raises(TransitionError):
        next_status(appt(status="cancelled"), PATIENT, "patient", "reschedule", NOW)


def test_only_nutritionist_completes_confirmed_past_appointment():
    past = appt(status="confirmed", starts_at=NOW - timedelta(hours=1))
    assert next_status(past, NUTRI, "nutritionist", "complete", NOW) == "completed"
    with pytest.raises(TransitionError) as exc:
        next_status(past, PATIENT, "patient", "complete", NOW)
    assert exc.value.status_code == 403


def test_cannot_complete_future_or_unconfirmed():
    with pytest.raises(TransitionError):
        next_status(appt(status="confirmed"), NUTRI, "nutritionist", "complete", NOW)  # futura
    with pytest.raises(TransitionError):
        next_status(appt(starts_at=NOW - timedelta(hours=1)), NUTRI, "nutritionist", "complete", NOW)  # pendente


def test_unknown_action_is_rejected():
    with pytest.raises(TransitionError):
        next_status(appt(), NUTRI, "nutritionist", "explode", NOW)
