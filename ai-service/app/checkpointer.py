from collections.abc import Iterator, Sequence
from threading import Lock
from typing import Any
from uuid import UUID

from langchain_core.runnables import RunnableConfig
from langgraph.checkpoint.base import (
    WRITES_IDX_MAP,
    BaseCheckpointSaver,
    ChannelVersions,
    Checkpoint,
    CheckpointMetadata,
    CheckpointTuple,
    get_checkpoint_id,
    get_checkpoint_metadata,
)
from psycopg_pool import ConnectionPool


_CheckpointKey = tuple[str, str, str, str, str]
_PendingWrite = tuple[str, str, int, str, str, Any]


class TenantCheckpointSaver(BaseCheckpointSaver[str]):
    def __init__(self, pool: ConnectionPool):
        super().__init__()
        self.pool = pool
        self._write_lock = Lock()
        self._pending_writes: dict[_CheckpointKey, list[_PendingWrite]] = {}

    def has_pending_writes(self, config: RunnableConfig | None = None) -> bool:
        with self._write_lock:
            if config is None:
                return bool(self._pending_writes)
            scope = self._scope(config)
            return any(key[:4] == scope for key in self._pending_writes)

    @staticmethod
    def _insert_writes(
        connection: Any,
        key: _CheckpointKey,
        writes: Sequence[_PendingWrite],
    ) -> None:
        for task_id, task_path, write_idx, channel, value_type, value_data in writes:
            connection.execute(
                """
                insert into public.ai_graph_checkpoint_writes (
                  agency_id, lead_id, thread_id, checkpoint_ns, checkpoint_id,
                  task_id, task_path, write_idx, channel, value_type, value_data
                ) values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                on conflict (
                  agency_id, lead_id, thread_id, checkpoint_ns, checkpoint_id,
                  task_id, write_idx
                ) do nothing
                """,
                (*key, task_id, task_path, write_idx, channel, value_type, value_data),
            )

    @staticmethod
    def _scope(config: RunnableConfig) -> tuple[str, str, str, str]:
        configurable = config.get("configurable", {})
        try:
            agency_id = str(UUID(str(configurable["agency_id"])))
            lead_id = str(UUID(str(configurable["lead_id"])))
        except (KeyError, ValueError) as error:
            raise ValueError("Checkpoint access requires valid agency_id and lead_id.") from error

        thread_id = configurable.get("thread_id")
        expected_thread_id = f"{agency_id}:{lead_id}"
        if thread_id != expected_thread_id:
            raise ValueError("Checkpoint thread does not match its agency and lead.")

        checkpoint_ns = str(configurable.get("checkpoint_ns", ""))
        return agency_id, lead_id, thread_id, checkpoint_ns

    def _writes(
        self,
        agency_id: str,
        lead_id: str,
        thread_id: str,
        checkpoint_ns: str,
        checkpoint_id: str,
    ) -> list[tuple[str, str, Any]]:
        with self.pool.connection() as connection:
            rows = connection.execute(
                """
                select task_id, channel, value_type, value_data
                from public.ai_graph_checkpoint_writes
                where agency_id = %s
                  and lead_id = %s
                  and thread_id = %s
                  and checkpoint_ns = %s
                  and checkpoint_id = %s
                order by task_path, task_id, write_idx
                """,
                (agency_id, lead_id, thread_id, checkpoint_ns, checkpoint_id),
            ).fetchall()
        return [
            (task_id, channel, self.serde.loads_typed((value_type, bytes(value))))
            for task_id, channel, value_type, value in rows
        ]

    def get_tuple(self, config: RunnableConfig) -> CheckpointTuple | None:
        agency_id, lead_id, thread_id, checkpoint_ns = self._scope(config)
        checkpoint_id = get_checkpoint_id(config)
        query = """
            select checkpoint_id, parent_checkpoint_id, checkpoint_type, checkpoint_data,
                   metadata_type, metadata_data
            from public.ai_graph_checkpoints
            where agency_id = %s
              and lead_id = %s
              and thread_id = %s
              and checkpoint_ns = %s
        """
        params: list[Any] = [agency_id, lead_id, thread_id, checkpoint_ns]
        if checkpoint_id:
            query += " and checkpoint_id = %s"
            params.append(checkpoint_id)
        query += " order by checkpoint_id desc limit 1"

        with self.pool.connection() as connection:
            row = connection.execute(query, params).fetchone()
        if row is None:
            return None

        saved_id, parent_id, checkpoint_type, checkpoint_bytes, metadata_type, metadata_bytes = row
        saved_config: RunnableConfig = {
            "configurable": {
                "agency_id": agency_id,
                "lead_id": lead_id,
                "thread_id": thread_id,
                "checkpoint_ns": checkpoint_ns,
                "checkpoint_id": saved_id,
            }
        }
        parent_config = None
        if parent_id:
            parent_config = {
                "configurable": {
                    **saved_config["configurable"],
                    "checkpoint_id": parent_id,
                }
            }
        return CheckpointTuple(
            config=saved_config,
            checkpoint=self.serde.loads_typed((checkpoint_type, bytes(checkpoint_bytes))),
            metadata=self.serde.loads_typed((metadata_type, bytes(metadata_bytes))),
            parent_config=parent_config,
            pending_writes=self._writes(
                agency_id, lead_id, thread_id, checkpoint_ns, saved_id
            ),
        )

    def list(
        self,
        config: RunnableConfig | None,
        *,
        filter: dict[str, Any] | None = None,
        before: RunnableConfig | None = None,
        limit: int | None = None,
    ) -> Iterator[CheckpointTuple]:
        if config is None:
            raise ValueError("Listing checkpoints requires an agency-scoped config.")
        agency_id, lead_id, thread_id, checkpoint_ns = self._scope(config)
        if before is not None and self._scope(before) != (
            agency_id,
            lead_id,
            thread_id,
            checkpoint_ns,
        ):
            raise ValueError("Checkpoint cursor belongs to a different tenant thread.")

        query = """
            select checkpoint_id, parent_checkpoint_id, checkpoint_type, checkpoint_data,
                   metadata_type, metadata_data
            from public.ai_graph_checkpoints
            where agency_id = %s
              and lead_id = %s
              and thread_id = %s
              and checkpoint_ns = %s
        """
        params: list[Any] = [agency_id, lead_id, thread_id, checkpoint_ns]
        selected_id = get_checkpoint_id(config)
        if selected_id:
            query += " and checkpoint_id = %s"
            params.append(selected_id)
        before_id = get_checkpoint_id(before) if before else None
        if before_id:
            query += " and checkpoint_id < %s"
            params.append(before_id)
        query += " order by checkpoint_id desc"
        if limit is not None:
            if limit < 0:
                raise ValueError("Checkpoint list limit must not be negative.")
            query += " limit %s"
            params.append(limit)

        with self.pool.connection() as connection:
            rows = connection.execute(query, params).fetchall()

        for row in rows:
            saved_id, parent_id, checkpoint_type, checkpoint_bytes, metadata_type, metadata_bytes = row
            metadata = self.serde.loads_typed((metadata_type, bytes(metadata_bytes)))
            if filter and not all(metadata.get(key) == value for key, value in filter.items()):
                continue
            saved_config: RunnableConfig = {
                "configurable": {
                    "agency_id": agency_id,
                    "lead_id": lead_id,
                    "thread_id": thread_id,
                    "checkpoint_ns": checkpoint_ns,
                    "checkpoint_id": saved_id,
                }
            }
            parent_config = None
            if parent_id:
                parent_config = {
                    "configurable": {
                        **saved_config["configurable"],
                        "checkpoint_id": parent_id,
                    }
                }
            yield CheckpointTuple(
                config=saved_config,
                checkpoint=self.serde.loads_typed(
                    (checkpoint_type, bytes(checkpoint_bytes))
                ),
                metadata=metadata,
                parent_config=parent_config,
                pending_writes=self._writes(
                    agency_id, lead_id, thread_id, checkpoint_ns, saved_id
                ),
            )

    def put(
        self,
        config: RunnableConfig,
        checkpoint: Checkpoint,
        metadata: CheckpointMetadata,
        new_versions: ChannelVersions,
    ) -> RunnableConfig:
        agency_id, lead_id, thread_id, checkpoint_ns = self._scope(config)
        checkpoint_type, checkpoint_bytes = self.serde.dumps_typed(checkpoint)
        saved_metadata = get_checkpoint_metadata(config, metadata)
        metadata_type, metadata_bytes = self.serde.dumps_typed(saved_metadata)
        parent_id = get_checkpoint_id(config)
        key = (agency_id, lead_id, thread_id, checkpoint_ns, checkpoint["id"])

        with self._write_lock:
            with self.pool.connection() as connection:
                connection.execute(
                    """
                    insert into public.ai_graph_checkpoints (
                      agency_id, lead_id, thread_id, checkpoint_ns, checkpoint_id,
                      parent_checkpoint_id, checkpoint_type, checkpoint_data, metadata_type, metadata_data
                    ) values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    on conflict (agency_id, lead_id, thread_id, checkpoint_ns, checkpoint_id)
                    do update set
                      parent_checkpoint_id = excluded.parent_checkpoint_id,
                      checkpoint_type = excluded.checkpoint_type,
                      checkpoint_data = excluded.checkpoint_data,
                      metadata_type = excluded.metadata_type,
                      metadata_data = excluded.metadata_data
                    """,
                    (
                        agency_id,
                        lead_id,
                        thread_id,
                        checkpoint_ns,
                        checkpoint["id"],
                        parent_id,
                        checkpoint_type,
                        checkpoint_bytes,
                        metadata_type,
                        metadata_bytes,
                    ),
                )
                self._insert_writes(
                    connection, key, self._pending_writes.get(key, ())
                )
            self._pending_writes.pop(key, None)
        return {
            "configurable": {
                **config["configurable"],
                "checkpoint_id": checkpoint["id"],
            }
        }

    def put_writes(
        self,
        config: RunnableConfig,
        writes: Sequence[tuple[str, Any]],
        task_id: str,
        task_path: str = "",
    ) -> None:
        agency_id, lead_id, thread_id, checkpoint_ns = self._scope(config)
        checkpoint_id = get_checkpoint_id(config)
        if checkpoint_id is None:
            raise ValueError("Checkpoint writes require checkpoint_id.")
        if not writes:
            return

        key = (agency_id, lead_id, thread_id, checkpoint_ns, checkpoint_id)
        pending: list[_PendingWrite] = []
        for index, (channel, value) in enumerate(writes):
            value_type, value_bytes = self.serde.dumps_typed(value)
            pending.append(
                (
                    task_id,
                    task_path,
                    WRITES_IDX_MAP.get(channel, index),
                    channel,
                    value_type,
                    value_bytes,
                )
            )

        with self._write_lock:
            with self.pool.connection() as connection:
                parent_exists = connection.execute(
                    """
                    select 1 from public.ai_graph_checkpoints
                    where agency_id = %s and lead_id = %s and thread_id = %s
                      and checkpoint_ns = %s and checkpoint_id = %s
                    """,
                    key,
                ).fetchone()
                if parent_exists:
                    self._insert_writes(connection, key, pending)
                    return
                lead_exists = connection.execute(
                    """
                    select 1 from public.leads
                    where agency_id = %s and id = %s
                    """,
                    (agency_id, lead_id),
                ).fetchone()
                if not lead_exists:
                    raise ValueError(
                        "Checkpoint write violates the agency-scoped foreign key."
                    )
            self._pending_writes.setdefault(key, []).extend(pending)

    def delete_thread(self, thread_id: str) -> None:
        raise NotImplementedError(
            "Thread deletion requires tenant context and is disabled in this service."
        )
