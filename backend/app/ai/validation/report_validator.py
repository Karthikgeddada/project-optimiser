"""Final safety pass over reports before persistence.

- neutralises "lacks/cannot/unable" phrasing into evidence-based language
- verifies every evidence claim actually appears in the resume
- coerces invalid skill statuses to not_demonstrated (evidence removed)
"""

from __future__ import annotations

import re
from typing import Any

_LACKS_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\bdoes not have\b", re.I), "has no demonstrated evidence for"),
    (re.compile(r"\blacks?\b", re.I), "has no demonstrated evidence for"),
    (re.compile(r"\bis missing\b", re.I), "has no demonstrated evidence for"),
    (re.compile(r"\bcannot\b", re.I), "shows no evidence of being able to"),
    (re.compile(r"\bunable to\b", re.I), "shows no evidence of being able to"),
    (re.compile(r"\bnever\s+worked\s+with\b", re.I), "shows no evidence of working with"),
    (re.compile(r"\bno experience (?:with|in)\b", re.I), "no demonstrated experience with"),
]

_MIN_TOKEN_OVERLAP = 0.7


def _neutralise(text: Any) -> Any:
    if isinstance(text, str):
        for pattern, replacement in _LACKS_PATTERNS:
            text = pattern.sub(replacement, text)
        return text
    if isinstance(text, list):
        return [_neutralise(item) for item in text]
    if isinstance(text, dict):
        return {k: _neutralise(v) for k, v in text.items()}
    return text


def _tokens(text: str) -> set[str]:
    return {t for t in re.findall(r"[a-z0-9+#.]+", (text or "").lower()) if len(t) > 1}


def _claim_supported(claim: str, resume_text: str) -> bool:
    haystack = _tokens(resume_text)
    claim_lower = (claim or "").lower().strip()
    if not claim_lower:
        return False
    if claim_lower in (resume_text or "").lower():
        return True
    claim_tokens = _tokens(claim)
    if not claim_tokens:
        return False
    overlap = len(claim_tokens & haystack) / len(claim_tokens)
    return overlap >= _MIN_TOKEN_OVERLAP


def validate_and_clean_report(report: dict[str, Any], resume_text: str) -> dict[str, Any]:
    cleaned = _neutralise(dict(report))

    evidence = cleaned.get("evidence") or []
    verified: list[dict[str, Any]] = []
    for item in evidence:
        claim = (item or {}).get("claim") or ""
        if _claim_supported(claim, resume_text):
            verified.append({"claim": claim, "source": (item or {}).get("source") or "Resume"})
    cleaned["evidence"] = verified

    skills = cleaned.get("skills") or []
    for entry in skills:
        status = (entry or {}).get("status")
        if status not in {"demonstrated", "related", "not_demonstrated"}:
            entry["status"] = "not_demonstrated"
            entry["evidence"] = None
        if status == "not_demonstrated":
            entry["evidence"] = None
    return cleaned
