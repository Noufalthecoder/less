"""Pure structuring step: parsed pages/blocks -> section tree + retrieval chunks.

Section boundaries, table structure and page numbers are preserved (blueprint §4.2):
never flatten the whole document into one string.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any

from less_api.clients.ml import ParsedBlock, ParsedPage, ParsedTable, ParseResult

CHUNK_TARGET_CHARS = 1200
CHUNK_MAX_CHARS = 1800


@dataclass(slots=True)
class SectionDraft:
    index: int
    title: str
    level: int
    parent: int | None
    page_start: int | None
    page_end: int | None
    texts: list[str] = field(default_factory=list)

    @property
    def text(self) -> str:
        return "\n\n".join(self.texts)


@dataclass(slots=True)
class ChunkDraft:
    ordinal: int
    section: int
    kind: str
    page_number: int | None
    text: str
    meta: dict[str, Any] = field(default_factory=dict)


@dataclass(slots=True)
class Structured:
    sections: list[SectionDraft]
    chunks: list[ChunkDraft]
    page_count: int


def render_table(table: ParsedTable, caption: str = "") -> str:
    lines = [caption.strip()] if caption.strip() else []
    if table.columns:
        lines.append(" | ".join(table.columns))
    for row in table.rows:
        if table.columns and len(row) == len(table.columns):
            lines.append("; ".join(f"{c}: {v}" for c, v in zip(table.columns, row, strict=True)))
        else:
            lines.append(" | ".join(row))
    return "\n".join(lines)


def estimate_tokens(text: str) -> int:
    return max(1, len(text) // 4)


def build_structure(parsed: ParseResult, default_title: str = "Introduction") -> Structured:
    sections: list[SectionDraft] = []
    chunks: list[ChunkDraft] = []
    buffer: list[str] = []
    buffer_page: int | None = None

    def current_section(page: int) -> SectionDraft:
        if not sections:
            sections.append(SectionDraft(0, default_title, 1, None, page, page))
        sec = sections[-1]
        sec.page_end = page
        return sec

    def flush() -> None:
        nonlocal buffer, buffer_page
        if buffer and sections:
            text = "\n\n".join(buffer).strip()
            if text:
                chunks.append(
                    ChunkDraft(len(chunks), sections[-1].index, "text", buffer_page, text)
                )
        buffer, buffer_page = [], None

    def add_text(text: str, page: int) -> None:
        nonlocal buffer_page
        sec = current_section(page)
        sec.texts.append(text)
        if buffer and (
            buffer_page != page or sum(map(len, buffer)) + len(text) > CHUNK_TARGET_CHARS
        ):
            flush()
        if buffer_page is None:
            buffer_page = page
        if len(text) > CHUNK_MAX_CHARS:
            flush()
            for piece in _split_long(text, CHUNK_TARGET_CHARS):
                chunks.append(ChunkDraft(len(chunks), sec.index, "text", page, piece))
            return
        buffer.append(text)

    pages: list[ParsedPage] = sorted(parsed.pages, key=lambda p: p.number)
    for page in pages:
        for block in page.blocks:
            _handle_block(block, page.number, sections, chunks, add_text, flush, current_section)
    flush()
    return Structured(sections, chunks, len(pages))


def _handle_block(
    block: ParsedBlock,
    page: int,
    sections: list[SectionDraft],
    chunks: list[ChunkDraft],
    add_text: Any,
    flush: Any,
    current_section: Any,
) -> None:
    text = (block.text or "").strip()
    if block.kind == "heading" and text:
        flush()
        level = max(1, min(block.level or 1, 6))
        parent = next((s.index for s in reversed(sections) if s.level < level), None)
        sections.append(SectionDraft(len(sections), text, level, parent, page, page))
    elif block.kind == "table" and block.table is not None:
        flush()
        sec = current_section(page)
        rendered = render_table(block.table, text)
        sec.texts.append(rendered)
        chunks.append(
            ChunkDraft(
                len(chunks),
                sec.index,
                "table",
                page,
                rendered,
                {"table": block.table.model_dump(), "caption": text or None},
            )
        )
    elif block.kind == "image":
        if text:
            flush()
            sec = current_section(page)
            chunks.append(ChunkDraft(len(chunks), sec.index, "image", page, text))
    elif text:
        add_text(text, page)


_SENT = re.compile(r"(?<=[.!?])\s+")


def _split_long(text: str, target: int) -> list[str]:
    pieces: list[str] = []
    cur = ""
    for sent in _SENT.split(text):
        if cur and len(cur) + len(sent) + 1 > target:
            pieces.append(cur)
            cur = ""
        cur = f"{cur} {sent}".strip()
        while len(cur) > CHUNK_MAX_CHARS:
            pieces.append(cur[:target])
            cur = cur[target:]
    if cur:
        pieces.append(cur)
    return pieces


_MD_HEADING = re.compile(r"^(#{1,6})\s+(.*)$")


def parse_text_locally(text: str) -> ParseResult:
    """Plain text / Markdown needs no Docling: headings via '#', paragraphs via blank lines."""
    blocks: list[ParsedBlock] = []
    para: list[str] = []

    def end_para() -> None:
        if para:
            joined = " ".join(p.strip() for p in para).strip()
            if joined:
                is_list = all(p.lstrip().startswith(("-", "*", "•")) for p in para)
                blocks.append(ParsedBlock(kind="list" if is_list else "paragraph", text=joined))
            para.clear()

    for line in text.splitlines():
        m = _MD_HEADING.match(line.strip())
        if m:
            end_para()
            blocks.append(
                ParsedBlock(kind="heading", text=m.group(2).strip(), level=len(m.group(1)))
            )
        elif not line.strip():
            end_para()
        else:
            para.append(line)
    end_para()
    return ParseResult(pages=[ParsedPage(number=1, blocks=blocks)], metadata={"parser": "local"})
