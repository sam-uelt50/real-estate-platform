from uuid import UUID

from app.main import process_pending_leads
from scripts.process_pending_leads import _parse_args


def test_include_manual_review_cli_flag_defaults_off():
    assert _parse_args([]).include_manual_review is False
    assert _parse_args(["--include-manual-review"]).include_manual_review is True


def test_catchup_passes_manual_review_option_to_pending_query():
    captured = {}

    class FakeRepository:
        def get_pending_lead_ids(
            self, agency_id, *, include_manual_review=False
        ):
            captured["agency_id"] = agency_id
            captured["include_manual_review"] = include_manual_review
            return []

    class FakeService:
        repository = FakeRepository()

    agency_id = UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")

    assert (
        process_pending_leads(
            FakeService(), agency_id, include_manual_review=True
        )
        == 0
    )
    assert captured == {
        "agency_id": agency_id,
        "include_manual_review": True,
    }
