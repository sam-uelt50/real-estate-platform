from contextlib import contextmanager
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.checkpointer import TenantCheckpointSaver
from app.config import Settings
from app.main import create_app
from app.repository import LeadRepository, TenantResourceNotFound
from app.schemas import ExtractedLeadFields, LeadQualification, ProcessingOutcome


AGENCY_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
AGENCY_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
LEAD_A = "11111111-1111-4111-8111-111111111111"
LEAD_B = "22222222-2222-4222-8222-222222222222"


class FakeResponse:
    def __init__(self, data):
        self.data = data


class FakeSupabaseQuery:
    def __init__(self, client, table):
        self.client = client
        self.table_name = table
        self.filters = {}
        self.operation = "select"
        self.row = None
        self.single = False
        self.row_limit = None

    def select(self, columns):
        return self

    def order(self, key, desc=False):
        return self

    def limit(self, count):
        self.row_limit = count
        return self

    def eq(self, key, value):
        self.filters[key] = value
        return self

    def maybe_single(self):
        self.single = True
        return self

    def upsert(self, row, on_conflict):
        self.operation = "upsert"
        self.row = row
        self.client.upserts.append((self.table_name, row))
        return self

    def execute(self):
        if self.operation == "upsert":
            rows = self.client.rows.setdefault(self.table_name, [])
            existing = next(
                (
                    row
                    for row in rows
                    if row.get("agency_id") == self.row["agency_id"]
                    and row.get("lead_id") == self.row["lead_id"]
                ),
                None,
            )
            if existing is None:
                rows.append(self.row)
                existing = self.row
            else:
                existing.update(self.row)
            return FakeResponse([existing])
        rows = self.client.rows.get(self.table_name, [])
        matches = [
            row
            for row in rows
            if all(str(row.get(key)) == str(value) for key, value in self.filters.items())
        ]
        if self.row_limit is not None:
            matches = matches[: self.row_limit]
        if self.table_name in {
            "leads",
            "deployment_settings",
            "properties",
            "viewing_appointments",
        }:
            if self.table_name != "leads" or self.single:
                assert "agency_id" in self.filters
        data = (matches[0] if matches else None) if self.single else matches
        return FakeResponse(data)


class FakeSupabase:
    def __init__(self):
        self.rows = {
            "deployment_settings": [
                {"agency_id": AGENCY_A, "singleton": True},
                {"agency_id": AGENCY_B, "singleton": True},
            ],
            "leads": [
                {
                    "id": LEAD_A,
                    "agency_id": AGENCY_A,
                    "property_id": None,
                    "name": "Agency A Lead",
                    "email": "a@example.test",
                    "phone": "+15550100001",
                    "message": "Looking for a home",
                },
                {
                    "id": LEAD_B,
                    "agency_id": AGENCY_B,
                    "property_id": None,
                    "name": "Agency B Lead",
                    "email": "b@example.test",
                    "phone": "+15550100002",
                    "message": "Looking for a home",
                },
            ],
            "properties": [
                {
                    "id": LEAD_B,
                    "agency_id": AGENCY_B,
                    "slug": "agency-b-home",
                    "title": "Agency B Home",
                    "location": "Bayside",
                    "is_published": True,
                }
            ],
            "viewing_appointments": [
                {
                    "agency_id": AGENCY_A,
                    "lead_id": LEAD_A,
                    "requested_for": "2026-12-20",
                    "preferred_time": "Afternoon",
                },
                {
                    "agency_id": AGENCY_B,
                    "lead_id": LEAD_B,
                    "requested_for": "2026-12-21",
                    "preferred_time": "Morning",
                },
            ],
            "lead_ai_results": [],
        }
        self.upserts = []

    def table(self, name):
        return FakeSupabaseQuery(self, name)


def test_agency_a_cannot_read_or_write_agency_b_leads_or_properties():
    client = FakeSupabase()
    repository = LeadRepository(client)

    with pytest.raises(TenantResourceNotFound):
        repository.get_lead(UUID(AGENCY_A), UUID(LEAD_B))
    assert repository.get_property_context(UUID(AGENCY_A), UUID(LEAD_B)) is None
    with pytest.raises(TenantResourceNotFound):
        repository.save_result(
            agency_id=UUID(AGENCY_A),
            lead_id=UUID(LEAD_B),
            extracted=ExtractedLeadFields(budget=100000),
            qualification=LeadQualification(score=50, summary="Interested"),
            draft_reply="Thank you for your inquiry.",
            provider="ollama",
            model="test-model",
        )
    assert client.upserts == []


def test_viewing_request_lookup_is_scoped_to_agency_and_lead():
    repository = LeadRepository(FakeSupabase())

    request = repository.get_viewing_request(UUID(AGENCY_A), UUID(LEAD_A))
    assert request is not None
    assert request.requested_for.isoformat() == "2026-12-20"
    assert request.preferred_time == "Afternoon"
    assert repository.get_viewing_request(UUID(AGENCY_A), UUID(LEAD_B)) is None


def test_property_title_lookup_is_scoped_to_agency():
    repository = LeadRepository(FakeSupabase())

    assert (
        repository.get_property_title(UUID(AGENCY_B), UUID(LEAD_B))
        == "Agency B Home"
    )
    assert repository.get_property_title(UUID(AGENCY_A), UUID(LEAD_B)) is None


def test_saved_ai_result_is_a_draft_and_tenant_keyed():
    client = FakeSupabase()
    repository = LeadRepository(client)

    repository.save_result(
        agency_id=UUID(AGENCY_A),
        lead_id=UUID(LEAD_A),
        extracted=ExtractedLeadFields(budget=100000, area="Bayside"),
        qualification=LeadQualification(score=50, summary="Interested"),
        draft_reply="Thank you for your inquiry.",
        provider="ollama",
        model="test-model",
    )

    table, row = client.upserts[0]
    assert table == "lead_ai_results"
    assert row["agency_id"] == AGENCY_A
    assert row["lead_id"] == LEAD_A
    assert row["reply_status"] == "draft"
    assert row["needs_manual_review"] is False


def test_saved_ai_result_can_be_marked_for_manual_review():
    client = FakeSupabase()
    repository = LeadRepository(client)

    repository.save_result(
        agency_id=UUID(AGENCY_A),
        lead_id=UUID(LEAD_A),
        extracted=ExtractedLeadFields(),
        qualification=LeadQualification(score=0, summary="Manual review required."),
        draft_reply="A generic fallback reply.",
        provider="ollama",
        model="test-model",
        needs_manual_review=True,
    )

    _, row = client.upserts[0]
    assert row["needs_manual_review"] is True


def test_pending_lead_lookup_is_tenant_scoped_and_excludes_saved_results():
    client = FakeSupabase()
    repository = LeadRepository(client)

    assert repository.get_pending_lead_ids(UUID(AGENCY_A)) == [UUID(LEAD_A)]

    client.rows["lead_ai_results"].append(
        {
            "agency_id": AGENCY_A,
            "lead_id": LEAD_A,
            "needs_manual_review": False,
        }
    )
    assert repository.get_pending_lead_ids(UUID(AGENCY_A)) == []

    client.rows["lead_ai_results"][0]["needs_manual_review"] = True
    assert repository.get_pending_lead_ids(UUID(AGENCY_A)) == []
    assert repository.get_pending_lead_ids(
        UUID(AGENCY_A), include_manual_review=True
    ) == [UUID(LEAD_A)]


def test_repeated_webhooks_upsert_only_one_result_row():
    client = FakeSupabase()
    repository = LeadRepository(client)

    def process(agency_id, lead_id):
        repository.save_result(
            agency_id=agency_id,
            lead_id=lead_id,
            extracted=ExtractedLeadFields(budget=100000),
            qualification=LeadQualification(score=50, summary="Interested"),
            draft_reply="Thank you for your inquiry.",
            provider="ollama",
            model="test-model",
        )
        return ProcessingOutcome(
            agency_id=agency_id,
            lead_id=lead_id,
            result="draft_saved",
        )

    app = create_app(
        Settings(webhook_shared_secret=SecretStr("s" * 40)),
        processor=process,
    )
    webhook = {
        "type": "INSERT",
        "table": "leads",
        "schema": "public",
        "record": {"id": LEAD_A, "agency_id": AGENCY_A},
    }
    test_client = TestClient(app)

    for _ in range(2):
        response = test_client.post(
            "/webhooks/supabase/leads",
            json=webhook,
            headers={"X-Webhook-Secret": "s" * 40},
        )
        assert response.status_code == 202

    assert len(client.rows["lead_ai_results"]) == 1
    assert client.rows["lead_ai_results"][0]["agency_id"] == AGENCY_A
    assert client.rows["lead_ai_results"][0]["lead_id"] == LEAD_A


class FakeCheckpointConnection:
    def __init__(self, pool):
        self.pool = pool

    def execute(self, query, params):
        normalized = " ".join(query.lower().split())
        if normalized.startswith("insert into public.ai_graph_checkpoints"):
            agency_id, lead_id, thread_id, namespace, checkpoint_id = params[:5]
            if (agency_id, lead_id) not in self.pool.lead_owners:
                raise ValueError("composite lead/agency foreign key violation")
            self.pool.checkpoints[
                (agency_id, lead_id, thread_id, namespace, checkpoint_id)
            ] = tuple(params[5:])
            return FakeCursor([])

        if normalized.startswith("insert into public.ai_graph_checkpoint_writes"):
            agency_id, lead_id, thread_id, namespace, checkpoint_id = params[:5]
            if (agency_id, lead_id, thread_id, namespace, checkpoint_id) not in self.pool.checkpoints:
                raise ValueError("checkpoint write foreign key violation")
            self.pool.writes.append(tuple(params))
            return FakeCursor([])

        if "from public.leads" in normalized:
            agency_id, lead_id = params
            exists = (agency_id, lead_id) in self.pool.lead_owners
            return FakeCursor([(1,)] if exists else [])

        assert "where agency_id = %s" in normalized
        if "from public.ai_graph_checkpoint_writes" in normalized:
            agency_id, lead_id, thread_id, namespace, checkpoint_id = params
            rows = [
                (row[5], row[8], row[9], row[10])
                for row in self.pool.writes
                if row[:5] == (agency_id, lead_id, thread_id, namespace, checkpoint_id)
            ]
            return FakeCursor(rows)

        agency_id, lead_id, thread_id, namespace = params[:4]
        checkpoint_id = params[4] if len(params) == 5 else None
        rows = []
        for key, value in self.pool.checkpoints.items():
            if key[:4] != (agency_id, lead_id, thread_id, namespace):
                continue
            if checkpoint_id is not None and key[4] != checkpoint_id:
                continue
            rows.append((key[4], *value))
        rows.sort(key=lambda row: row[0], reverse=True)
        if "limit 1" in normalized:
            rows = rows[:1]
        return FakeCursor(rows)


class FakeCursor:
    def __init__(self, rows):
        self.rows = rows

    def fetchone(self):
        return self.rows[0] if self.rows else None

    def fetchall(self):
        return self.rows


class FakeCheckpointPool:
    def __init__(self):
        self.lead_owners = {(AGENCY_A, LEAD_A), (AGENCY_B, LEAD_B)}
        self.checkpoints = {}
        self.writes = []

    @contextmanager
    def connection(self):
        yield FakeCheckpointConnection(self)


def checkpoint_config(agency_id, lead_id):
    return {
        "configurable": {
            "agency_id": agency_id,
            "lead_id": lead_id,
            "thread_id": f"{agency_id}:{lead_id}",
            "checkpoint_ns": "",
        }
    }


def checkpoint(checkpoint_id):
    return {
        "v": 1,
        "id": checkpoint_id,
        "ts": "2026-11-30T00:00:00+00:00",
        "channel_values": {"value": checkpoint_id},
        "channel_versions": {"value": 1},
        "versions_seen": {},
        "updated_channels": ["value"],
    }


def test_agency_scoped_checkpointer_blocks_cross_agency_reads_and_writes():
    pool = FakeCheckpointPool()
    saver = TenantCheckpointSaver(pool)
    saver.put(
        checkpoint_config(AGENCY_B, LEAD_B),
        checkpoint("b-checkpoint"),
        {"source": "input"},
        {},
    )
    saver.put_writes(
        {
            "configurable": {
                **checkpoint_config(AGENCY_B, LEAD_B)["configurable"],
                "checkpoint_id": "b-checkpoint",
            }
        },
        [("private", "agency B checkpoint write")],
        "task-b",
    )

    agency_a_reading_b = checkpoint_config(AGENCY_A, LEAD_B)
    assert saver.get_tuple(agency_a_reading_b) is None

    with pytest.raises(ValueError, match="foreign key"):
        saver.put(
            agency_a_reading_b,
            checkpoint("a-for-b-checkpoint"),
            {"source": "input"},
            {},
        )
    with pytest.raises(ValueError, match="foreign key"):
        saver.put_writes(
            {
                "configurable": {
                    **agency_a_reading_b["configurable"],
                    "checkpoint_id": "b-checkpoint",
                }
            },
            [("private", "agency A must not write agency B state")],
            "task-a",
        )
    assert len(pool.checkpoints) == 1
    assert len(pool.writes) == 1
    agency_b_checkpoint = saver.get_tuple(checkpoint_config(AGENCY_B, LEAD_B))
    assert agency_b_checkpoint is not None
    assert agency_b_checkpoint.pending_writes == [
        ("task-b", "private", "agency B checkpoint write")
    ]


def test_checkpoint_writes_are_flushed_after_the_parent_is_saved():
    pool = FakeCheckpointPool()
    saver = TenantCheckpointSaver(pool)
    config = checkpoint_config(AGENCY_A, LEAD_A)
    config["configurable"]["checkpoint_id"] = "pending-checkpoint"

    saver.put_writes(
        config,
        [("value", "buffered until checkpoint save")],
        "task-a",
    )

    assert saver.has_pending_writes()
    assert saver.has_pending_writes(config)
    assert pool.writes == []

    saver.put(
        checkpoint_config(AGENCY_A, LEAD_A),
        checkpoint("pending-checkpoint"),
        {"source": "input"},
        {},
    )

    assert not saver.has_pending_writes()
    assert len(pool.writes) == 1


def test_checkpointer_refuses_unscoped_listing_and_thread_deletion():
    saver = TenantCheckpointSaver(FakeCheckpointPool())
    with pytest.raises(ValueError, match="agency-scoped"):
        list(saver.list(None))
    with pytest.raises(NotImplementedError, match="tenant context"):
        saver.delete_thread(f"{AGENCY_B}:{LEAD_B}")
