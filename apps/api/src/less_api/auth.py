"""Author authentication. Better Auth (Next.js) issues JWTs; we verify them via JWKS.

DEV_AUTH_BYPASS=true maps every request to a fixed dev organisation/user (local only).
Share-link (reader) endpoints are public and scoped by the share token instead.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Annotated, Any

import anyio
import jwt
from fastapi import Depends, Request
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from less_api.db.models import Organisation, User
from less_api.deps import DbDep, ServicesDep
from less_api.errors import ForbiddenError, UnauthorizedError
from less_api.logging import get_logger

log = get_logger(__name__)


@dataclass(frozen=True, slots=True)
class Principal:
    user_id: uuid.UUID
    organisation_id: uuid.UUID
    email: str | None = None
    role: str = "author"


_dev_seeded: set[uuid.UUID] = set()


async def _ensure_org_user(
    db: DbDep, org_id: uuid.UUID, external_id: str, email: str | None, user_id: uuid.UUID | None
) -> uuid.UUID:
    await db.execute(
        insert(Organisation)
        .values(id=org_id, name=f"org-{str(org_id)[:8]}", slug=f"org-{org_id.hex}")
        .on_conflict_do_nothing(index_elements=["id"])
    )
    values: dict[str, Any] = {
        "organisation_id": org_id,
        "external_id": external_id,
        "email": email,
    }
    if user_id is not None:
        values["id"] = user_id
    await db.execute(
        insert(User).values(**values).on_conflict_do_nothing(index_elements=["external_id"])
    )
    row = (
        await db.execute(
            select(User.id, User.organisation_id).where(User.external_id == external_id)
        )
    ).one()
    if row.organisation_id != org_id:
        raise ForbiddenError("User belongs to a different organisation")
    await db.commit()
    uid: uuid.UUID = row.id
    return uid


async def get_current_principal(request: Request, services: ServicesDep, db: DbDep) -> Principal:
    settings = services.settings
    if settings.auth_bypass_active:
        if settings.dev_org_id not in _dev_seeded:
            await _ensure_org_user(
                db, settings.dev_org_id, "dev-user", "dev@localhost", settings.dev_user_id
            )
            _dev_seeded.add(settings.dev_org_id)
        return Principal(settings.dev_user_id, settings.dev_org_id, "dev@localhost", "owner")

    header = request.headers.get("authorization", "")
    if not header.lower().startswith("bearer "):
        raise UnauthorizedError("Missing bearer token")
    if services.jwks is None:
        raise UnauthorizedError("Authentication is not configured (AUTH_JWKS_URL)")
    token = header[7:].strip()
    try:
        signing_key = await anyio.to_thread.run_sync(services.jwks.get_signing_key_from_jwt, token)
        claims: dict[str, Any] = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256", "ES256", "EdDSA"],
            audience=settings.auth_audience,
            issuer=settings.auth_issuer,
            options={"verify_aud": settings.auth_audience is not None, "require": ["exp", "sub"]},
        )
    except jwt.PyJWTError as exc:
        log.info("jwt_rejected", error=str(exc))
        raise UnauthorizedError("Invalid token") from exc
    raw_org = claims.get(settings.auth_org_claim)
    try:
        org_id = uuid.UUID(str(raw_org))
    except ValueError as exc:
        raise ForbiddenError("Token has no organisation") from exc
    user_id = await _ensure_org_user(db, org_id, str(claims["sub"]), claims.get("email"), None)
    return Principal(user_id, org_id, claims.get("email"), str(claims.get("role", "author")))


PrincipalDep = Annotated[Principal, Depends(get_current_principal)]
