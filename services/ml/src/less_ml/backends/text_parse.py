"""Dependency-free parser for Markdown and plain text (no model needed).

Pages are split on form feed (``\\f``). Markdown headings, lists, pipe tables, images and
fenced code are recognised; everything else becomes paragraphs.
"""

from __future__ import annotations

import re

from less_ml.schemas import Block, Page, ParseMetadata, ParseResponse, Table

_HEADING = re.compile(r"^(#{1,6})\s+(.*?)\s*#*\s*$")
_LIST_ITEM = re.compile(r"^\s*(?:[-*+]|\d+[.)])\s+(.*)$")
_TABLE_SEP = re.compile(r"^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$")
_IMAGE = re.compile(r"^\s*!\[([^\]]*)\]\(([^)]*)\)\s*$")
_FENCE = re.compile(r"^\s*(```|~~~)")


def decode_text(data: bytes) -> str:
    return data.decode("utf-8-sig", errors="replace").replace("\r\n", "\n").replace("\r", "\n")


def _cells(line: str) -> list[str]:
    line = line.strip()
    if line.startswith("|"):
        line = line[1:]
    if line.endswith("|"):
        line = line[:-1]
    return [c.strip() for c in line.split("|")]


def _parse_markdown_page(text: str) -> list[Block]:
    blocks: list[Block] = []
    lines = text.split("\n")
    para: list[str] = []
    i = 0

    def flush() -> None:
        if para:
            blocks.append(Block(kind="paragraph", text=" ".join(s.strip() for s in para)))
            para.clear()

    while i < len(lines):
        line = lines[i]
        if not line.strip():
            flush()
            i += 1
            continue
        if fm := _FENCE.match(line):
            flush()
            fence = fm.group(1)
            body: list[str] = []
            i += 1
            while i < len(lines) and not lines[i].strip().startswith(fence):
                body.append(lines[i])
                i += 1
            i += 1
            if any(b.strip() for b in body):
                blocks.append(Block(kind="paragraph", text="\n".join(body)))
            continue
        if m := _HEADING.match(line):
            flush()
            blocks.append(Block(kind="heading", text=m.group(2), level=len(m.group(1))))
            i += 1
            continue
        if m := _IMAGE.match(line):
            flush()
            blocks.append(Block(kind="image", text=m.group(1)))
            i += 1
            continue
        if "|" in line and i + 1 < len(lines) and _TABLE_SEP.match(lines[i + 1]):
            flush()
            columns = _cells(line)
            rows: list[list[str]] = []
            i += 2
            while i < len(lines) and "|" in lines[i] and lines[i].strip():
                cells = _cells(lines[i])
                cells = (cells + [""] * len(columns))[: len(columns)]
                rows.append(cells)
                i += 1
            text = "\n".join(" | ".join(r) for r in [columns, *rows])
            blocks.append(Block(kind="table", text=text, table=Table(columns=columns, rows=rows)))
            continue
        if _LIST_ITEM.match(line):
            flush()
            items: list[str] = []
            while i < len(lines) and lines[i].strip():
                if m := _LIST_ITEM.match(lines[i]):
                    items.append(m.group(1).strip())
                elif items:  # continuation line
                    items[-1] += " " + lines[i].strip()
                i += 1
            blocks.append(Block(kind="list", text="\n".join(items)))
            continue
        para.append(line)
        i += 1
    flush()
    return blocks


def _parse_text_page(text: str) -> list[Block]:
    paragraphs = re.split(r"\n\s*\n", text)
    return [
        Block(kind="paragraph", text=" ".join(p.split()))
        for p in paragraphs
        if p.strip()
    ]


def parse_text_document(data: bytes, mime_type: str) -> ParseResponse:
    text = decode_text(data)
    is_md = mime_type == "text/markdown"
    page_texts = text.split("\f")
    pages = [
        Page(number=n, blocks=_parse_markdown_page(t) if is_md else _parse_text_page(t))
        for n, t in enumerate(page_texts, start=1)
    ]
    title = None
    for page in pages:
        heading = next((b for b in page.blocks if b.kind == "heading" and b.level == 1), None)
        if heading:
            title = heading.text
            break
    return ParseResponse(
        pages=pages,
        metadata=ParseMetadata(title=title, page_count=len(pages), mime_type=mime_type),
    )
