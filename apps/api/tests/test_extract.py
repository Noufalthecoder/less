from __future__ import annotations

import io
import zipfile

import pytest

from less_api.modules.ingestion.extract import (
    UnsupportedDocumentError,
    parse_document,
    plain_text,
)
from less_api.modules.ingestion.pipeline import build_structure

W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'


def make_docx() -> bytes:
    body = (
        '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Pricing</w:t></w:r></w:p>'
        "<w:p><w:r><w:t>Licence INR 4,50,000 per year.</w:t></w:r></w:p>"
        "<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Plan</w:t></w:r></w:p></w:tc>"
        "<w:tc><w:p><w:r><w:t>Price</w:t></w:r></w:p></w:tc></w:tr>"
        "<w:tr><w:tc><w:p><w:r><w:t>Basic</w:t></w:r></w:p></w:tc>"
        "<w:tc><w:p><w:r><w:t>INR 1,000</w:t></w:r></w:p></w:tc></w:tr></w:tbl>"
        '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'
        '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Security</w:t></w:r></w:p>'
        "<w:p><w:r><w:t>Data is encrypted at rest.</w:t></w:r></w:p>"
    )
    xml = f'<?xml version="1.0"?><w:document {W}><w:body>{body}</w:body></w:document>'
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("word/document.xml", xml)
    return buf.getvalue()


def test_docx_headings_tables_and_pages() -> None:
    parsed = parse_document("proposal.docx", make_docx())
    assert [p.number for p in parsed.pages] == [1, 2]
    kinds = [b.kind for b in parsed.pages[0].blocks]
    assert kinds == ["heading", "paragraph", "table"]
    assert parsed.pages[0].blocks[2].table is not None
    assert parsed.pages[0].blocks[2].table.rows == [["Basic", "INR 1,000"]]
    s = build_structure(parsed)
    assert [sec.title for sec in s.sections] == ["Pricing", "Security"]
    assert {c.kind for c in s.chunks} == {"text", "table"}
    assert next(c for c in s.chunks if "encrypted" in c.text).page_number == 2
    assert "INR 4,50,000" in plain_text(parsed)


def test_markdown_and_unsupported() -> None:
    parsed = parse_document("n.md", b"# Title\n\nHello world.\n\n## Next\n\n- a\n- b\n")
    s = build_structure(parsed)
    assert [sec.title for sec in s.sections] == ["Title", "Next"]
    with pytest.raises(UnsupportedDocumentError):
        parse_document("x.pptx", b"PK")
    with pytest.raises(UnsupportedDocumentError):
        parse_document("x.docx", b"not a zip")
