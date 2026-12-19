from __future__ import annotations

import os

# Tests never touch the dev database: everything runs against `less_test` (created and
# migrated on first use), with jobs awaited inline so each request is deterministic.
TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+asyncpg://localhost:5432/less_test"
)
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ.setdefault("JOB_BACKEND", "inline")
os.environ.setdefault("RATE_LIMIT_BACKEND", "memory")

import asyncio  # noqa: E402
import socket  # noqa: E402
from collections.abc import Iterator  # noqa: E402
from pathlib import Path  # noqa: E402

import httpx  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from less_api.config import Settings  # noqa: E402
from less_api.db.session import create_engine, create_session_factory  # noqa: E402
from less_api.main import create_app  # noqa: E402
from less_api.mvp.state import MvpState  # noqa: E402
from tests.fakes import MVP_TOKENS, FakeOllama  # noqa: E402

TOKENS = MVP_TOKENS
API_ROOT = Path(__file__).resolve().parents[1]


def ollama_handler(request: httpx.Request) -> httpx.Response:
    return FakeOllama()(request)


def db_reachable() -> bool:
    try:
        with socket.create_connection(("localhost", 5432), timeout=0.5):
            return True
    except OSError:
        return False


async def _prepare_test_db() -> None:
    import asyncpg

    dsn = TEST_DATABASE_URL.replace("+asyncpg", "")
    base, _, name = dsn.rpartition("/")
    admin = await asyncpg.connect(f"{base}/postgres")
    try:
        if not await admin.fetchval("SELECT 1 FROM pg_database WHERE datname = $1", name):
            await admin.execute(f'CREATE DATABASE "{name}"')
    finally:
        await admin.close()
    conn = await asyncpg.connect(dsn)
    try:
        await conn.execute("CREATE EXTENSION IF NOT EXISTS vector")
        await conn.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")
    finally:
        await conn.close()


async def _truncate() -> None:
    import asyncpg

    conn = await asyncpg.connect(TEST_DATABASE_URL.replace("+asyncpg", ""))
    try:
        tables = await conn.fetch(
            "SELECT tablename FROM pg_tables WHERE schemaname = 'public' "
            "AND tablename <> 'alembic_version'"
        )
        if tables:
            names = ", ".join(f'"{t["tablename"]}"' for t in tables)
            await conn.execute(f"TRUNCATE {names} CASCADE")
    finally:
        await conn.close()


@pytest.fixture(scope="session", autouse=True)
def test_database() -> None:
    if not db_reachable():
        return
    from alembic import command
    from alembic.config import Config

    asyncio.run(_prepare_test_db())
    cfg = Config(str(API_ROOT / "alembic.ini"))
    cfg.set_main_option("script_location", str(API_ROOT / "alembic"))
    cfg.set_main_option("sqlalchemy.url", TEST_DATABASE_URL)
    command.upgrade(cfg, "head")
    asyncio.run(_truncate())


def make_state(settings: Settings, handler: httpx.MockTransport | None = None) -> MvpState:
    engine = create_engine(settings, null_pool=True)
    return MvpState(
        settings=settings,
        engine=engine,
        sessions=create_session_factory(engine),
        http=httpx.AsyncClient(transport=handler or httpx.MockTransport(ollama_handler)),
    )


@pytest.fixture
def client(tmp_path: Path) -> Iterator[TestClient]:
    settings = Settings(upload_dir=str(tmp_path / "uploads"))
    with TestClient(create_app(settings, make_state(settings))) as c:
        yield c
