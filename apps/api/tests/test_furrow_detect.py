from __future__ import annotations

import uuid

from less_api.modules.furrow.detect import (
    ChunkView,
    LLMFindings,
    accept_llm_findings,
    locate_excerpt,
    prepass,
    sentence_spans,
)


def chunk(text: str, page: int = 1) -> ChunkView:
    return ChunkView(uuid.uuid4(), None, "text", page, text)


LONG = (
    "The platform, which was designed over several years together with hospital administrators "
    "and clinicians who wanted a single place to manage registrations, billing, pharmacy stock, "
    "laboratory orders and payroll, now connects every department so that no information has to "
    "be typed twice by anyone."
)


def test_locate_excerpt_exact_whitespace_and_missing() -> None:
    text = "Implementation is billed\nseparately at INR 1,20,000."
    assert locate_excerpt(text, "billed separately") == "billed\nseparately"
    assert locate_excerpt(text, "“Implementation is”") == "Implementation is"
    assert locate_excerpt(text, "billed together") is None
    assert locate_excerpt(text, "is") is None  # too short to be meaningful


def test_sentence_spans_are_exact_slices() -> None:
    text = "One. Two words here!\nThree?"
    assert [text[s:e] for s, e in sentence_spans(text)] == ["One.", "Two words here!", "Three?"]


def test_prepass_categories_and_exact_excerpts() -> None:
    chunks = [
        chunk("ZenoHosp connects 8 modules. Visit zenohosp.com for details. " + LONG, 1),
        chunk("The EMR syncs with the LIS. Zero manual re-entry and ∞ scalability.", 2),
        chunk("Zeno Hosp has nine modules. Support at zenohosp.in.", 3),
        chunk("Service Level Agreement (SLA) applies. The SLA is fully compliant.", 4),
    ]
    findings = prepass(chunks)
    by_id = {c.id: c for c in chunks}
    cats = {f.category for f in findings}
    assert {"dense", "undefined_term", "missing_evidence", "conflict"} <= cats
    for f in findings:
        assert f.excerpt
        assert f.excerpt in by_id[f.chunk_id].text
        assert 1 <= f.severity <= 3
        assert f.affected_roles
    terms = {f.details.get("term") for f in findings if f.category == "undefined_term"}
    assert {"EMR", "LIS"} <= terms
    assert "SLA" not in terms  # defined in the document
    conflicts = [f.details for f in findings if f.category == "conflict"]
    assert any(d.get("values") == [8, 9] for d in conflicts)
    assert any(d.get("domains") == ["zenohosp.com", "zenohosp.in"] for d in conflicts)
    assert any("variants" in d for d in conflicts)
    claims = {f.details.get("claim", "").lower() for f in findings}
    assert {"zero manual", "∞", "fully compliant"} <= claims


def test_llm_findings_are_validated() -> None:
    c = chunk("Implementation is billed separately at INR 1,20,000 within 30 days of signing.")
    result = LLMFindings.model_validate(
        {
            "findings": [
                {"chunk": "C1", "category": "ambiguous", "severity": "high",
                 "excerpt": "within 30  days of signing", "roles": ["ceo", "procurement"]},
                {"chunk": "C1", "category": "dense", "excerpt": "billed together later"},
                {"chunk": "C9", "category": "dense", "excerpt": "billed monthly in advance"},
                # passage text instead of a label: accepted because the excerpt is verbatim
                {"chunk": "Implementation is billed separately", "category": "dense",
                 "excerpt": "Implementation is billed separately"},
            ]
        }
    )  # fmt: skip
    accepted = accept_llm_findings(result, {"C1": c})
    assert len(accepted) == 2
    assert accepted[1].excerpt == "Implementation is billed separately"
    f = accepted[0]
    assert f.excerpt == "within 30 days of signing"
    assert f.excerpt in c.text
    assert f.severity == 3
    assert f.affected_roles == ["procurement"]  # unknown role ids dropped
    assert f.treatment == "highlight_assumption"  # default for the category
    assert f.detector == "llm"


def test_citation_markers_and_not_specified() -> None:
    from less_api.modules.conversation.service import assess_answer, marker_indices
    from less_api.retrieval.hybrid import EvidenceChunk

    assert marker_indices("a [1] b [2, 4] c [3-5] d [2–3]") == [1, 2, 4, 3, 4, 5, 2, 3]
    ev = [EvidenceChunk(str(uuid.uuid4()), "d", 1, "s", f"Fact {i}.", "retrieved") for i in "ab"]
    a = assess_answer("Not specified in the source. [1-2]", ev)
    assert a.unsupported
    assert a.grounded
    assert a.citations == []
    b = assess_answer("It is 7 days [1].", ev)
    assert not b.grounded  # 7 is not in the evidence


def test_bullet_lines_are_not_a_long_sentence() -> None:
    bullets = "\n".join(f"Step {i} item number {i} done" for i in range(12))
    assert not [f for f in prepass([chunk(bullets)]) if f.category == "dense"]
    assert [f for f in prepass([chunk(LONG)]) if f.category == "dense"]
