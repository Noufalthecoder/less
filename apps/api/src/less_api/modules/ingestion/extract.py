"""Local text extraction for PDF, DOCX, TXT and Markdown -> ParseResult (pages -> blocks).

No external service and no AGPL dependency: pypdf for PDF text per page, the standard library
(zipfile + ElementTree) for DOCX, and a tiny Markdown/plain-text splitter. Docling (layout,
tables, reading order) is the upgrade path via the ml-service `/parse` endpoint; it is not
installed locally, so PDFs are extracted as text per page and tables are not reconstructed.
"""

from __future__ import annotations

import io
import re
import zipfile
from pathlib import PurePath
from xml.etree import ElementTree as ET

from less_api.clients.ml import ParsedBlock, ParsedPage, ParsedTable, ParseResult
from less_api.modules.ingestion.pipeline import parse_text_locally

SUPPORTED_SUFFIXES = {".pdf", ".docx", ".txt", ".md", ".markdown"}

_WS = re.compile(r"[ \t\u00a0]+")
# "Z E N O H O S P": a run of single letters separated by spaces (decorative letter-spacing).
_LETTER_SPACED = re.compile(r"^(?:\S\s){3,}\S?$")
_PARA_MAX = 700


class UnsupportedDocumentError(ValueError):
    pass


def _clean_line(line: str) -> str:
    return _WS.sub(" ", line).strip()


def _is_heading_candidate(line: str) -> bool:
    if not (3 <= len(line) <= 80) or _LETTER_SPACED.match(line):
        return False
    if not re.search(r"[A-Za-z]", line) or line.endswith((".", ",", ";")):
        return False
    return len(line.split()) <= 10


def _pdf_page_blocks(text: str, number: int) -> list[ParsedBlock]:
    lines = [_clean_line(x) for x in text.splitlines()]
    blocks: list[ParsedBlock] = []
    title = next((ln for ln in lines if _is_heading_candidate(ln)), None)
    blocks.append(ParsedBlock(kind="heading", text=title or f"Page {number}", level=1))
    para: list[str] = []

    def end() -> None:
        if para:
            blocks.append(ParsedBlock(kind="paragraph", text="\n".join(para)))
            para.clear()

    for ln in lines:
        if not ln:
            end()
            continue
        para.append(ln)
        if sum(len(p) + 1 for p in para) >= _PARA_MAX and ln.endswith((".", "!", "?", ":")):
            end()
    end()
    return blocks


def parse_pdf(data: bytes) -> ParseResult:
    from pypdf import PdfReader

    reader = PdfReader(io.BytesIO(data))
    pages: list[ParsedPage] = []
    for i, page in enumerate(reader.pages, start=1):
        text = page.extract_text() or ""
        pages.append(ParsedPage(number=i, blocks=_pdf_page_blocks(text, i) if text.strip() else []))
    title = None
    try:
        title = (reader.metadata or {}).get("/Title")
    except Exception:
        title = None
    meta: dict[str, object] = {"parser": "pypdf", "page_count": len(pages)}
    if title:
        meta["title"] = str(title)
    return ParseResult(pages=pages, metadata=meta)


_W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


def _docx_text(el: ET.Element) -> str:
    parts: list[str] = []
    for node in el.iter():
        if node.tag == f"{_W}t" and node.text:
            parts.append(node.text)
        elif node.tag == f"{_W}tab":
            parts.append("\t")
        elif node.tag in (f"{_W}br", f"{_W}cr") and node.get(f"{_W}type") != "page":
            parts.append("\n")
    return _clean_line("".join(parts).replace("\n", " \n ")).replace(" \n ", "\n")


def _docx_page_breaks(el: ET.Element) -> int:
    n = 0
    for node in el.iter():
        if node.tag == f"{_W}lastRenderedPageBreak" or (
            node.tag == f"{_W}br" and node.get(f"{_W}type") == "page"
        ):
            n += 1
    return n


def parse_docx(data: bytes) -> ParseResult:
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as zf:
            xml = zf.read("word/document.xml")
    except (zipfile.BadZipFile, KeyError) as exc:
        raise UnsupportedDocumentError("Not a valid .docx file") from exc
    root = ET.fromstring(xml)
    body = root.find(f"{_W}body")
    pages: dict[int, list[ParsedBlock]] = {1: []}
    page = 1
    for child in list(body) if body is not None else []:
        page += _docx_page_breaks(child)
        pages.setdefault(page, [])
        if child.tag == f"{_W}p":
            text = _docx_text(child)
            if not text:
                continue
            style_el = child.find(f"{_W}pPr/{_W}pStyle")
            style = (style_el.get(f"{_W}val") or "") if style_el is not None else ""
            m = re.match(r"(?i)heading\s*(\d)", style)
            if m or style.lower() == "title":
                level = int(m.group(1)) if m else 1
                pages[page].append(ParsedBlock(kind="heading", text=text, level=level))
            elif child.find(f"{_W}pPr/{_W}numPr") is not None:
                pages[page].append(ParsedBlock(kind="list", text=f"- {text}"))
            else:
                pages[page].append(ParsedBlock(kind="paragraph", text=text))
        elif child.tag == f"{_W}tbl":
            rows: list[list[str]] = []
            for tr in child.iter(f"{_W}tr"):
                rows.append([_docx_text(tc).replace("\n", " ") for tc in tr.iter(f"{_W}tc")])
            rows = [r for r in rows if any(c.strip() for c in r)]
            if rows:
                pages[page].append(
                    ParsedBlock(kind="table", table=ParsedTable(columns=rows[0], rows=rows[1:]))
                )
    parsed = [ParsedPage(number=n, blocks=b) for n, b in sorted(pages.items()) if b]
    return ParseResult(pages=parsed, metadata={"parser": "docx-xml", "page_count": len(parsed)})


def parse_document(filename: str, data: bytes) -> ParseResult:
    suffix = PurePath(filename).suffix.lower()
    if suffix == ".pdf":
        return parse_pdf(data)
    if suffix == ".docx":
        return parse_docx(data)
    if suffix in {".txt", ".md", ".markdown"}:
        return parse_text_locally(data.decode("utf-8", errors="replace"))
    raise UnsupportedDocumentError(f"Unsupported file type: {suffix or 'unknown'}")


def plain_text(parsed: ParseResult) -> str:
    """Flatten to plain text (the MVP sidecar used by /chat with document_id)."""
    out: list[str] = []
    for page in parsed.pages:
        for b in page.blocks:
            if b.kind == "table" and b.table is not None:
                out.append("\n".join(" | ".join(r) for r in [b.table.columns, *b.table.rows]))
            elif b.text:
                out.append(b.text)
    return "\n\n".join(out)
