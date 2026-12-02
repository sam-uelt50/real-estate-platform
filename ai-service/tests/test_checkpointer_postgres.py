import os
from pathlib import Path
from typing import TypedDict
from urllib.parse import urlparse
from uuid import uuid4

from dotenv import dotenv_values
import psycopg
import pytest
from langgraph.graph import END, START, StateGraph
from psycopg_pool import ConnectionPool

from app.checkpointer import TenantCheckpointSaver


DEV_PROJECT_REF = "faomisnldjxannqydyzo"
AI_SERVICE_DIR = Path(__file__).resolve().parents[1]


@pytest.mark.skipif(
    os.environ.get("RUN_POSTGRES_CHECKPOINTER_TEST") != "1",
    reason="Requires explicit approval to run against SUPABASE_DB_URL.",
)
def test_langgraph_checkpointer_saves_initial_writes_in_postgres():
    env_values = dotenv_values(AI_SERVICE_DIR / ".env")
    database_url = os.environ.get("SUPABASE_DB_URL") or env_values.get(
        "SUPABASE_DB_URL"
    )
    supabase_url = os.environ.get("SUPABASE_URL") or env_values.get("SUPABASE_URL")
    if not database_url or not supabase_url:
        pytest.fail("Supabase test connection settings are required.")
    if (
        urlparse(supabase_url).hostname != f"{DEV_PROJECT_REF}.supabase.co"
        or DEV_PROJECT_REF not in database_url
    ):
        pytest.fail("The Postgres integration test is restricted to the dev project.")

    agency_id = uuid4()
    lead_id = uuid4()
    suffix = uuid4().hex
    thread_id = f"{agency_id}:{lead_id}"

    with psycopg.connect(database_url) as connection:
        connection.execute(
            "insert into public.agencies (id, name, slug) values (%s, %s, %s)",
            (agency_id, "Checkpointer integration test", f"it-checkpointer-{suffix}"),
        )
        connection.execute(
            """
            insert into public.leads (id, agency_id, name, email, phone, message)
            values (%s, %s, %s, %s, %s, %s)
            """,
            (
                lead_id,
                agency_id,
                "Checkpointer Test Lead",
                f"checkpointer-{suffix}@example.test",
                "+15550100999",
                "Fake checkpointer integration data.",
            ),
        )

    pool = None
    try:
        pool = ConnectionPool(
            conninfo=database_url, min_size=1, max_size=2, open=True
        )

        class State(TypedDict):
            value: str

        def echo(state: State) -> State:
            return {"value": state["value"]}

        builder = StateGraph(State)
        builder.add_node("echo", echo)
        builder.add_edge(START, "echo")
        builder.add_edge("echo", END)
        saver = TenantCheckpointSaver(pool)
        graph = builder.compile(checkpointer=saver)

        result = graph.invoke(
            {"value": "fake integration payload"},
            config={
                "configurable": {
                    "agency_id": str(agency_id),
                    "lead_id": str(lead_id),
                    "thread_id": thread_id,
                }
            },
        )
        with pool.connection() as connection:
            checkpoint_count, checkpoint_namespaces = connection.execute(
                """
                select count(*),
                       coalesce(
                         array_agg(distinct checkpoint_ns order by checkpoint_ns),
                         array[]::text[]
                       )
                from public.ai_graph_checkpoints
                where agency_id = %s and lead_id = %s and thread_id = %s
                """,
                (agency_id, lead_id, thread_id),
            ).fetchone()
            write_count, write_namespaces = connection.execute(
                """
                select count(*),
                       coalesce(
                         array_agg(distinct checkpoint_ns order by checkpoint_ns),
                         array[]::text[]
                       )
                from public.ai_graph_checkpoint_writes
                where agency_id = %s and lead_id = %s and thread_id = %s
                """,
                (agency_id, lead_id, thread_id),
            ).fetchone()
        print(
            f"Checkpoint rows: {checkpoint_count}; "
            f"namespaces: {checkpoint_namespaces}"
        )
        print(
            f"Checkpoint write rows: {write_count}; "
            f"namespaces: {write_namespaces}"
        )

        assert result["value"] == "fake integration payload"
        assert checkpoint_count > 0
        assert write_count > 0
        assert not saver.has_pending_writes()
    finally:
        try:
            if pool is not None:
                pool.close()
        finally:
            with psycopg.connect(database_url) as connection:
                connection.execute(
                    """
                    delete from public.ai_graph_checkpoints
                    where agency_id = %s and lead_id = %s
                      and thread_id = %s
                    """,
                    (agency_id, lead_id, thread_id),
                )
                connection.execute(
                    "delete from public.leads where id = %s and agency_id = %s",
                    (lead_id, agency_id),
                )
                connection.execute(
                    "delete from public.agencies where id = %s",
                    (agency_id,),
                )
