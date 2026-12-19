"""Job bodies wiring the services together: ingest -> (auto) analyse; generate brochure.

Routers call `submit_*`; each returns the job id (row in `jobs`, pollable at GET /jobs/{id}).
"""

from __future__ import annotations

import uuid
from typing import Any

from less_api.logging import get_logger
from less_api.services import Services

log = get_logger(__name__)


async def submit_ingest(services: Services, document_id: uuid.UUID, org_id: uuid.UUID) -> uuid.UUID:
    from less_api.modules.ingestion.service import ingest_document

    async def body() -> dict[str, Any]:
        async with services.session_factory() as db:
            version_id = await ingest_document(
                db,
                document_id=document_id,
                storage=services.storage,
                ml=services.ml,
                router=services.router,
            )
        out: dict[str, Any] = {"document_version_id": str(version_id)}
        if services.settings.auto_analyse:
            job = await submit_analyse(services, version_id, org_id)
            out["analyse_job_id"] = str(job)
        return out

    return await services.jobs.submit(
        "ingest", body, target_id=document_id, org_id=org_id, celery_arg=str(document_id)
    )


async def submit_analyse(
    services: Services,
    version_id: uuid.UUID,
    org_id: uuid.UUID,
    roles: list[str] | None = None,
) -> uuid.UUID:
    from less_api.modules.document_intelligence.service import (
        analyse_document_version,
        mark_analysis_pending,
    )

    roles = roles or list(services.settings.analysis_roles)
    await mark_analysis_pending(services.session_factory, version_id, org_id, roles)

    async def body() -> dict[str, Any]:
        return await analyse_document_version(
            services.session_factory,
            services.router,
            services.retriever,
            version_id,
            roles=roles,
            llm_max_chunks=services.settings.furrow_llm_max_chunks,
        )

    return await services.jobs.submit(
        "analyse", body, target_id=version_id, org_id=org_id, celery_arg=str(version_id)
    )


async def submit_generate(
    services: Services, brochure_id: uuid.UUID, org_id: uuid.UUID
) -> uuid.UUID:
    from less_api.modules.generation.service import generate_brochure

    async def body() -> dict[str, Any]:
        async with services.session_factory() as db:
            pages = await generate_brochure(db, services.router, brochure_id)
        return {"pages": pages}

    return await services.jobs.submit(
        "generate", body, target_id=brochure_id, org_id=org_id, celery_arg=str(brochure_id)
    )
