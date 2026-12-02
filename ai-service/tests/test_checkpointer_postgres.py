import os
from typing import TypedDict
from uuid import uuid4

import psycopg
import pytest
from langgraph.graph import END, START, StateGraph
from psycopg_pool import ConnectionPool

from app.checkpointer import TenantCheckpointSaver


@pytest.mark.skipif(
    os.environ.get("RUN_POSTGRES_CHECKPOINTER_TEST") != "1",
    reason="Requires explicit approval to run against SUPABASE_DB_URL.",
)
def test_langgraph_checkpointer_saves_initial_writes_in_postgres():
    database_url = os.environ.get("SUPABASE_DB_URL")
    if not database_url:
        pytest.fail("SUPABASE_DB_URL must be set for this integration test.")

    agency_id = uuid4()
    lead_id = uuid4()
    suffix = uuid4().hex
    thread_id = f"{agency_id}:{lead_id}"
    checkpoint_ns = f"test-checkpointer-{suffix}"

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
        graph = builder.compile(checkpointer=TenantCheckpointSaver(pool))

        result = graph.invoke(
            {"value": "fake integration payload"},
            config={
                "configurable": {
                    "agency_id": str(agency_id),
                    "lead_id": str(lead_id),
                    "thread_id": thread_id,
                    "checkpoint_ns": checkpoint_ns,
                }
            },
        )
        assert result["value"] == "fake integration payload"
        with pool.connection() as connection:
            checkpoint_count = connection.execute(
                """
                select count(*) from public.ai_graph_checkpoints
                where agency_id = %s and lead_id = %s
                  and thread_id = %s and checkpoint_ns = %s
                """,
                (agency_id, lead_id, thread_id, checkpoint_ns),
            ).fetchone()[0]
            write_count = connection.execute(
                """
                select count(*) from public.ai_graph_checkpoint_writes
                where agency_id = %s and lead_id = %s
                  and thread_id = %s and checkpoint_ns = %s
                """,
                (agency_id, lead_id, thread_id, checkpoint_ns),
            ).fetchone()[0]
        assert checkpoint_count > 0
        assert write_count > 0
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
                      and thread_id = %s and checkpoint_ns = %s
                    """,
                    (agency_id, lead_id, thread_id, checkpoint_ns),
                )
                connection.execute(
                    "delete from public.leads where id = %s and agency_id = %s",
                    (lead_id, agency_id),
                )
                connection.execute(
                    "delete from public.agencies where id = %s",
                    (agency_id,),
                )
