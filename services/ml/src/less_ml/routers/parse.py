from __future__ import annotations

from pathlib import PurePath
from typing import Annotated, Any

from fastapi import APIRouter, Depends, File, UploadFile

from less_ml.backends import DOCLING
from less_ml.backends.text_parse import parse_text_document
from less_ml.deps import AppState, get_state, read_upload
from less_ml.errors import BadInputError, UnsupportedMediaError
from less_ml.schemas import ParseResponse

router = APIRouter(tags=["parse"])

PDF = "application/pdf"
DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
MARKDOWN = "text/markdown"
TEXT = "text/plain"

_BY_EXT = {
    ".pdf": PDF,
    ".docx": DOCX,
    ".pptx": PPTX,
    ".md": MARKDOWN,
    ".markdown": MARKDOWN,
    ".txt": TEXT,
}
_BY_CONTENT_TYPE = {
    PDF: PDF,
    DOCX: DOCX,
    PPTX: PPTX,
    MARKDOWN: MARKDOWN,
    "text/x-markdown": MARKDOWN,
    TEXT: TEXT,
}
_MAGIC = {PDF: b"%PDF", DOCX: b"PK", PPTX: b"PK"}


def detect_mime(filename: str | None, content_type: str | None) -> str:
    ext = PurePath(filename or "").suffix.lower()
    if ext in _BY_EXT:
        return _BY_EXT[ext]
    ctype = (content_type or "").split(";")[0].strip().lower()
    if ctype in _BY_CONTENT_TYPE:
        return _BY_CONTENT_TYPE[ctype]
    raise UnsupportedMediaError(
        f"unsupported file type {ext or ctype or 'unknown'!r}; expected pdf, docx, pptx, md or txt"
    )


@router.post("/parse")
async def parse(
    state: Annotated[AppState, Depends(get_state)],
    file: Annotated[UploadFile, File(description="pdf, docx, pptx, md or txt")],
) -> ParseResponse:
    mime = detect_mime(file.filename, file.content_type)
    data = await read_upload(file, state.settings.parse_max_bytes)

    if mime in (MARKDOWN, TEXT):
        return parse_text_document(data, mime)

    magic = _MAGIC[mime]
    if not data.startswith(magic):
        raise BadInputError(f"file content does not look like {mime}")

    ext = {PDF: ".pdf", DOCX: ".docx", PPTX: ".pptx"}[mime]
    name = PurePath(file.filename or "upload").name
    filename = name if name.lower().endswith(ext) else f"{name}{ext}"

    def run(engine: Any) -> ParseResponse:
        result: ParseResponse = engine.parse(data, filename, mime)
        return result

    result: ParseResponse = await state.registry.run(
        DOCLING,
        run,
        limiter=state.limiters["parse"],
        timeout=state.settings.parse_timeout_seconds,
    )
    return result
