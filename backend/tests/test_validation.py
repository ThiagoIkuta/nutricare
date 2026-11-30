import pytest
from fastapi import HTTPException

from app.services.meal_log_service import _validate_reaction
from app.services.validation import clean_text, parse_instant, parse_optional_number


def test_parse_instant_converts_to_utc():
    assert parse_instant("2026-11-30T09:30:00-03:00", "x") == "2026-11-30T12:30:00+00:00"
    assert parse_instant("2026-11-30T12:30:00.000Z", "x") == "2026-11-30T12:30:00+00:00"


@pytest.mark.parametrize("raw", ["", "   ", None, "ontem", "2026-11-30T12:30:00"])
def test_parse_instant_rejects_missing_invalid_or_naive(raw):
    with pytest.raises(HTTPException) as exc:
        parse_instant(raw, "x")
    assert exc.value.status_code == 422


def test_parse_optional_number():
    assert parse_optional_number(None, "x") is None
    assert parse_optional_number("  ", "x") is None
    assert parse_optional_number("350", "x") == 350
    assert parse_optional_number("12,5", "x") == 12.5


@pytest.mark.parametrize("raw", ["abc", "-1"])
def test_parse_optional_number_rejects_invalid(raw):
    with pytest.raises(HTTPException):
        parse_optional_number(raw, "x")


def test_clean_text():
    assert clean_text("  oi  ", "x") == "oi"
    assert clean_text("   ", "x") is None
    with pytest.raises(HTTPException):
        clean_text("", "x", required=True)
    with pytest.raises(HTTPException):
        clean_text("a" * 2001, "x")


def test_validate_reaction():
    assert _validate_reaction(None) is None
    for reaction in ("approved", "warning", "rejected"):
        assert _validate_reaction(reaction) == reaction
    with pytest.raises(HTTPException):
        _validate_reaction("like")
