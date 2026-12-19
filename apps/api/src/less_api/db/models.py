"""SQLAlchemy ORM models. All tenant tables carry organisation_id."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from pgvector.sqlalchemy import Vector
from sqlalchemy import (
    BigInteger,
    Boolean,
    Computed,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy import text as sql
from sqlalchemy.dialects.postgresql import JSONB, TSVECTOR
from sqlalchemy.orm import Mapped, mapped_column

from less_api.db.base import Base, TenantScoped, Timestamped, UUIDPk

EMBEDDING_DIM = 1024

JSONDict = dict[str, Any]


class Organisation(UUIDPk, Timestamped, Base):
    __tablename__ = "organisations"
    name: Mapped[str] = mapped_column(String(200))
    slug: Mapped[str] = mapped_column(String(100), unique=True)


class User(UUIDPk, Timestamped, TenantScoped, Base):
    __tablename__ = "users"
    email: Mapped[str | None] = mapped_column(String(320))
    name: Mapped[str | None] = mapped_column(String(200))
    external_id: Mapped[str] = mapped_column(String(200), unique=True)
    role: Mapped[str] = mapped_column(String(32), server_default="author")


class Document(UUIDPk, Timestamped, TenantScoped, Base):
    __tablename__ = "documents"
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    filename: Mapped[str] = mapped_column(String(512))
    mime_type: Mapped[str] = mapped_column(String(200))
    size_bytes: Mapped[int] = mapped_column(BigInteger)
    sha256: Mapped[str] = mapped_column(String(64))
    storage_key: Mapped[str] = mapped_column(String(1024))
    status: Mapped[str] = mapped_column(String(16), server_default="uploaded", index=True)
    page_count: Mapped[int | None] = mapped_column(Integer)
    error: Mapped[str | None] = mapped_column(Text)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=sql("now()"), onupdate=sql("now()")
    )


class DocumentVersion(UUIDPk, Timestamped, TenantScoped, Base):
    __tablename__ = "document_versions"
    __table_args__ = (
        UniqueConstraint("document_id", "version", name="uq_document_versions_doc_ver"),
    )
    document_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("documents.id", ondelete="CASCADE"), index=True
    )
    version: Mapped[int] = mapped_column(Integer)
    storage_key: Mapped[str] = mapped_column(String(1024))
    sha256: Mapped[str] = mapped_column(String(64))
    meta: Mapped[JSONDict] = mapped_column("metadata", JSONB, server_default=sql("'{}'::jsonb"))


class DocumentSection(UUIDPk, Timestamped, TenantScoped, Base):
    __tablename__ = "document_sections"
    document_version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("document_versions.id", ondelete="CASCADE"), index=True
    )
    parent_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("document_sections.id", ondelete="CASCADE")
    )
    ordinal: Mapped[int] = mapped_column(Integer)
    title: Mapped[str] = mapped_column(Text)
    level: Mapped[int] = mapped_column(Integer, server_default="1")
    page_start: Mapped[int | None] = mapped_column(Integer)
    page_end: Mapped[int | None] = mapped_column(Integer)
    text: Mapped[str] = mapped_column(Text, server_default="")


class SourceChunk(UUIDPk, Timestamped, TenantScoped, Base):
    __tablename__ = "source_chunks"
    __table_args__ = (
        Index("ix_source_chunks_tsv", "tsv", postgresql_using="gin"),
        Index(
            "ix_source_chunks_text_trgm",
            "text",
            postgresql_using="gin",
            postgresql_ops={"text": "gin_trgm_ops"},
        ),
        Index(
            "ix_source_chunks_embedding_hnsw",
            "embedding",
            postgresql_using="hnsw",
            postgresql_ops={"embedding": "vector_cosine_ops"},
        ),
    )
    document_version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("document_versions.id", ondelete="CASCADE"), index=True
    )
    section_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("document_sections.id", ondelete="SET NULL"), index=True
    )
    ordinal: Mapped[int] = mapped_column(Integer)
    kind: Mapped[str] = mapped_column(String(16), server_default="text")
    page_number: Mapped[int | None] = mapped_column(Integer)
    text: Mapped[str] = mapped_column(Text)
    token_count: Mapped[int] = mapped_column(Integer, server_default="0")
    meta: Mapped[JSONDict] = mapped_column("metadata", JSONB, server_default=sql("'{}'::jsonb"))
    embedding: Mapped[list[float] | None] = mapped_column(Vector(EMBEDDING_DIM))
    tsv: Mapped[str] = mapped_column(
        TSVECTOR, Computed("to_tsvector('english', coalesce(text, ''))", persisted=True)
    )


class FrictionFinding(UUIDPk, Timestamped, TenantScoped, Base):
    __tablename__ = "friction_findings"
    document_version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("document_versions.id", ondelete="CASCADE"), index=True
    )
    section_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("document_sections.id", ondelete="CASCADE")
    )
    chunk_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("source_chunks.id", ondelete="CASCADE")
    )
    category: Mapped[str] = mapped_column(String(64))
    severity: Mapped[int] = mapped_column(SmallInteger)  # 1 low .. 3 high
    excerpt: Mapped[str | None] = mapped_column(Text)  # exact substring of chunk.text
    explanation: Mapped[str] = mapped_column(Text)
    treatment: Mapped[str | None] = mapped_column(String(64))
    affected_roles: Mapped[list[str]] = mapped_column(JSONB, server_default=sql("'[]'::jsonb"))
    detector: Mapped[str] = mapped_column(String(16), server_default="heuristic")
    details: Mapped[JSONDict] = mapped_column(JSONB, server_default=sql("'{}'::jsonb"))


class DocumentAnalysis(UUIDPk, Timestamped, TenantScoped, Base):
    """One row per document version: document intelligence + Furrow run status."""

    __tablename__ = "document_analyses"
    document_version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("document_versions.id", ondelete="CASCADE"), unique=True
    )
    status: Mapped[str] = mapped_column(String(16), server_default="pending")
    stage: Mapped[str | None] = mapped_column(String(32))
    doc_type: Mapped[str | None] = mapped_column(String(64))
    summary: Mapped[str | None] = mapped_column(Text)
    summary_chunk_ids: Mapped[list[str]] = mapped_column(JSONB, server_default=sql("'[]'::jsonb"))
    key_facts: Mapped[list[JSONDict]] = mapped_column(JSONB, server_default=sql("'[]'::jsonb"))
    roles: Mapped[list[str]] = mapped_column(JSONB, server_default=sql("'[]'::jsonb"))
    error: Mapped[str | None] = mapped_column(Text)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=sql("now()"), onupdate=sql("now()")
    )


class StakeholderRequirement(UUIDPk, Timestamped, TenantScoped, Base):
    __tablename__ = "stakeholder_requirements"
    __table_args__ = (
        Index("ix_stakeholder_requirements_version_role", "document_version_id", "role"),
    )
    document_version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("document_versions.id", ondelete="CASCADE")
    )
    role: Mapped[str] = mapped_column(String(64))
    requirement: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(16))  # addressed | partial | gap
    evidence_chunk_ids: Mapped[list[str]] = mapped_column(JSONB, server_default=sql("'[]'::jsonb"))
    note: Mapped[str | None] = mapped_column(Text)
    ordinal: Mapped[int] = mapped_column(Integer, server_default="0")


class Job(UUIDPk, Timestamped, Base):
    """Background job bookkeeping (in-process runner or Celery)."""

    __tablename__ = "jobs"
    organisation_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("organisations.id", ondelete="CASCADE"), index=True
    )
    kind: Mapped[str] = mapped_column(String(32))
    target_id: Mapped[uuid.UUID | None] = mapped_column(index=True)
    status: Mapped[str] = mapped_column(String(16), server_default="queued")
    backend: Mapped[str] = mapped_column(String(16), server_default="inprocess")
    error: Mapped[str | None] = mapped_column(Text)
    result: Mapped[JSONDict] = mapped_column(JSONB, server_default=sql("'{}'::jsonb"))
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Brochure(UUIDPk, Timestamped, TenantScoped, Base):
    __tablename__ = "brochures"
    document_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("documents.id", ondelete="CASCADE"), index=True
    )
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    title: Mapped[str] = mapped_column(Text)
    role: Mapped[str | None] = mapped_column(String(64), index=True)  # stakeholder persona id
    status: Mapped[str] = mapped_column(String(16), server_default="draft")
    generation_status: Mapped[str] = mapped_column(String(16), server_default="pending")
    generation_error: Mapped[str | None] = mapped_column(Text)
    theme: Mapped[JSONDict] = mapped_column(
        JSONB, server_default=sql("""'{"primary": "#111827", "font": "Inter"}'::jsonb""")
    )
    settings: Mapped[JSONDict] = mapped_column(JSONB, server_default=sql("'{}'::jsonb"))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=sql("now()"), onupdate=sql("now()")
    )


class BrochureVersion(UUIDPk, Timestamped, TenantScoped, Base):
    """status='draft' is the single editable working copy.

    status='published' rows are immutable snapshots.
    """

    __tablename__ = "brochure_versions"
    __table_args__ = (
        Index(
            "uq_brochure_versions_published",
            "brochure_id",
            "version",
            unique=True,
            postgresql_where=sql("status = 'published'"),
        ),
        Index(
            "uq_brochure_versions_one_draft",
            "brochure_id",
            unique=True,
            postgresql_where=sql("status = 'draft'"),
        ),
    )
    brochure_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("brochures.id", ondelete="CASCADE"), index=True
    )
    document_version_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("document_versions.id", ondelete="SET NULL")
    )
    version: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(16))
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class BrochurePage(UUIDPk, Timestamped, TenantScoped, Base):
    __tablename__ = "brochure_pages"
    brochure_version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("brochure_versions.id", ondelete="CASCADE"), index=True
    )
    title: Mapped[str] = mapped_column(Text)
    order: Mapped[int] = mapped_column("order", Integer)
    role_tags: Mapped[list[str]] = mapped_column(JSONB, server_default=sql("'[]'::jsonb"))
    blocks: Mapped[list[JSONDict]] = mapped_column(JSONB, server_default=sql("'[]'::jsonb"))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=sql("now()"), onupdate=sql("now()")
    )


class ShareLink(UUIDPk, Timestamped, TenantScoped, Base):
    __tablename__ = "share_links"
    token: Mapped[str] = mapped_column(String(128), unique=True)
    brochure_version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("brochure_versions.id", ondelete="CASCADE"), index=True
    )
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ReaderSession(UUIDPk, Timestamped, TenantScoped, Base):
    __tablename__ = "reader_sessions"
    share_link_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("share_links.id", ondelete="CASCADE"), index=True
    )
    brochure_version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("brochure_versions.id", ondelete="CASCADE"), index=True
    )
    role: Mapped[str | None] = mapped_column(String(64))
    priorities: Mapped[list[str]] = mapped_column(JSONB, server_default=sql("'[]'::jsonb"))
    language: Mapped[str] = mapped_column(String(8), server_default="en")
    client_hash: Mapped[str | None] = mapped_column(String(64))
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ReaderEvent(UUIDPk, Timestamped, TenantScoped, Base):
    __tablename__ = "reader_events"
    session_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("reader_sessions.id", ondelete="CASCADE"), index=True
    )
    type: Mapped[str] = mapped_column(String(48), index=True)
    page_id: Mapped[uuid.UUID | None] = mapped_column(index=True)
    block_id: Mapped[str | None] = mapped_column(String(64))
    ts: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    data: Mapped[JSONDict] = mapped_column(JSONB, server_default=sql("'{}'::jsonb"))


class Conversation(UUIDPk, Timestamped, TenantScoped, Base):
    __tablename__ = "conversations"
    session_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("reader_sessions.id", ondelete="CASCADE"), index=True
    )
    summary: Mapped[str | None] = mapped_column(Text)


class Message(UUIDPk, Timestamped, TenantScoped, Base):
    __tablename__ = "messages"
    conversation_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("conversations.id", ondelete="CASCADE"), index=True
    )
    role: Mapped[str] = mapped_column(String(16))
    content: Mapped[str] = mapped_column(Text)
    content_en: Mapped[str | None] = mapped_column(Text)
    language: Mapped[str] = mapped_column(String(8), server_default="en")
    page_id: Mapped[uuid.UUID | None] = mapped_column(index=True)
    block_id: Mapped[str | None] = mapped_column(String(64))
    selected_text: Mapped[str | None] = mapped_column(Text)
    citations: Mapped[list[JSONDict]] = mapped_column(JSONB, server_default=sql("'[]'::jsonb"))
    grounded: Mapped[bool | None] = mapped_column(Boolean)
    unsupported: Mapped[bool | None] = mapped_column(Boolean)
    translation_fallback: Mapped[bool] = mapped_column(Boolean, server_default=sql("false"))
    cache_hit: Mapped[bool] = mapped_column(Boolean, server_default=sql("false"))


class Feedback(UUIDPk, Timestamped, TenantScoped, Base):
    __tablename__ = "feedback"
    __table_args__ = (UniqueConstraint("session_id", "message_id", name="uq_feedback_session_msg"),)
    session_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("reader_sessions.id", ondelete="CASCADE"), index=True
    )
    message_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("messages.id", ondelete="CASCADE"), index=True
    )
    rating: Mapped[str] = mapped_column(String(16))
    comment: Mapped[str | None] = mapped_column(Text)


class RewriteProposal(UUIDPk, Timestamped, TenantScoped, Base):
    __tablename__ = "rewrite_proposals"
    brochure_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("brochures.id", ondelete="CASCADE"), index=True
    )
    page_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("brochure_pages.id", ondelete="CASCADE"), index=True
    )
    block_id: Mapped[str] = mapped_column(String(64))
    original_text: Mapped[str] = mapped_column(Text)
    proposed_text: Mapped[str] = mapped_column(Text)
    instruction: Mapped[str | None] = mapped_column(Text)
    validation: Mapped[JSONDict] = mapped_column(JSONB, server_default=sql("'{}'::jsonb"))
    status: Mapped[str] = mapped_column(String(16), server_default="proposed")
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )


class LLMCall(UUIDPk, Base):
    __tablename__ = "llm_calls"
    organisation_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("organisations.id", ondelete="SET NULL"), index=True
    )
    task: Mapped[str] = mapped_column(String(32), index=True)
    model: Mapped[str] = mapped_column(String(100))
    prompt_tokens: Mapped[int | None] = mapped_column(Integer)
    completion_tokens: Mapped[int | None] = mapped_column(Integer)
    latency_ms: Mapped[int] = mapped_column(Integer)
    cache_hit: Mapped[bool] = mapped_column(Boolean, server_default=sql("false"))
    success: Mapped[bool] = mapped_column(Boolean, server_default=sql("true"))
    error: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=sql("now()"), index=True
    )
