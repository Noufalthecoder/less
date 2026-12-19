"""Docling (MIT) parser for PDF / DOCX / PPTX with MPS acceleration."""

from __future__ import annotations

from io import BytesIO
from typing import Any

from less_ml.schemas import Block, Page, ParseMetadata, ParseResponse, Table

_SKIP_LABELS = {"page_header", "page_footer", "caption", "footnote"}


class DoclingEngine:
    def __init__(self, device: str, ocr: bool = False, threads: int = 4) -> None:
        from docling.datamodel.base_models import InputFormat
        from docling.datamodel.pipeline_options import PdfPipelineOptions
        from docling.document_converter import DocumentConverter, PdfFormatOption

        try:
            from docling.datamodel.accelerator_options import AcceleratorDevice, AcceleratorOptions
        except ImportError:  # older docling
            from docling.datamodel.pipeline_options import (  # type: ignore[no-redef]
                AcceleratorDevice,
                AcceleratorOptions,
            )

        accel = {"mps": AcceleratorDevice.MPS, "cuda": AcceleratorDevice.CUDA}.get(
            device, AcceleratorDevice.CPU
        )
        opts = PdfPipelineOptions(do_ocr=ocr, do_table_structure=True)
        opts.accelerator_options = AcceleratorOptions(num_threads=threads, device=accel)
        self._converter = DocumentConverter(
            allowed_formats=[InputFormat.PDF, InputFormat.DOCX, InputFormat.PPTX],
            format_options={InputFormat.PDF: PdfFormatOption(pipeline_options=opts)},
        )
        # Load layout/table models now so load time isn't charged to the first request's timeout.
        self._converter.initialize_pipeline(InputFormat.PDF)

    def parse(self, data: bytes, filename: str, mime_type: str) -> ParseResponse:
        from docling.datamodel.base_models import DocumentStream

        result = self._converter.convert(DocumentStream(name=filename, stream=BytesIO(data)))
        return docling_to_response(result.document, mime_type)


def _label(item: Any) -> str:
    label = getattr(item, "label", "")
    return str(getattr(label, "value", label))


def _table(item: Any) -> Table:
    grid = getattr(getattr(item, "data", None), "grid", None) or []
    rows = [[str(getattr(cell, "text", "")).strip() for cell in row] for row in grid]
    if not rows:
        return Table(columns=[], rows=[])
    return Table(columns=rows[0], rows=rows[1:])


def docling_to_response(doc: Any, mime_type: str) -> ParseResponse:
    pages: dict[int, list[Block]] = {}
    title: str | None = None

    for item, _depth in doc.iterate_items():
        label = _label(item)
        if label in _SKIP_LABELS:
            continue
        prov = getattr(item, "prov", None) or []
        page_no = int(getattr(prov[0], "page_no", 1)) if prov else 1
        blocks = pages.setdefault(page_no, [])
        text = str(getattr(item, "text", "") or "").strip()

        if label == "title":
            title = title or text
            blocks.append(Block(kind="heading", text=text, level=1))
        elif label == "section_header":
            level = int(getattr(item, "level", 1) or 1)
            blocks.append(Block(kind="heading", text=text, level=min(level + 1, 6)))
        elif label == "list_item":
            if blocks and blocks[-1].kind == "list":
                blocks[-1].text += "\n" + text
            else:
                blocks.append(Block(kind="list", text=text))
        elif label in ("table", "document_index"):
            table = _table(item)
            caption = item.caption_text(doc) if hasattr(item, "caption_text") else ""
            body = "\n".join(" | ".join(r) for r in [table.columns, *table.rows] if r)
            blocks.append(
                Block(kind="table", text=f"{caption}\n{body}".strip(), table=table)
            )
        elif label in ("picture", "chart"):
            caption = item.caption_text(doc) if hasattr(item, "caption_text") else ""
            blocks.append(Block(kind="image", text=caption or ""))
        elif text:
            blocks.append(Block(kind="paragraph", text=text))

    try:
        page_count = int(doc.num_pages())
    except Exception:
        page_count = 0
    page_count = max(page_count, max(pages, default=1))
    out = [Page(number=n, blocks=pages.get(n, [])) for n in range(1, page_count + 1)]
    return ParseResponse(
        pages=out,
        metadata=ParseMetadata(title=title, page_count=page_count, mime_type=mime_type),
    )
