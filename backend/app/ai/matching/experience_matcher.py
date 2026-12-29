"""Experience matching from documented dates only - no assumptions."""

from __future__ import annotations

import re
from datetime import date

from pydantic import BaseModel

from app.ai.extraction.schemas import ResumeStructured

_MONTHS = {
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
    "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
}
_MONTH_WORD = r"(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*"
_RANGE_RE = re.compile(
    rf"({_MONTH_WORD}\s+\d{{4}}|\d{{4}})\s*(?:-|to|until|–|—)\s*({_MONTH_WORD}\s+\d{{4}}|\d{{4}}|present|current|now)",
    re.IGNORECASE,
)


def _parse_endpoint(token: str, *, end: bool) -> date | None:
    token = token.strip().lower()
    if token in {"present", "current", "now"}:
        return date.today()
    month = 12 if end else 1
    year_match = re.search(r"([a-z]+)?\s*(\d{4})", token)
    if year_match:
        prefix = year_match.group(1) or ""
        month = _MONTHS.get(prefix[:3], month)
        return date(int(year_match.group(2)), month, 1)
    return None


class ExperienceMatchResult(BaseModel):
    required_years: int | None
    documented_years: float
    date_ranges_used: int
    score: float
    meets_requirement: bool
    note: str


def compute_documented_years(resume: ResumeStructured) -> tuple[float, int]:
    """Merge non-overlapping documented date ranges; (years, range count)."""
    ranges: list[tuple[date, date]] = []
    for entry in resume.experience:
        if entry.start_date and entry.end_date:
            source = f"{entry.start_date} - {entry.end_date} {entry.summary or ''}"
        else:
            source = " ".join(filter(None, [entry.start_date or "", entry.end_date or "", entry.summary or ""]))
        for match in _RANGE_RE.finditer(source):
            start = _parse_endpoint(match.group(1), end=False)
            end = _parse_endpoint(match.group(2), end=True)
            if start and end and end > start:
                ranges.append((start, end))

    if not ranges:
        return 0.0, 0

    parsed_count = len(ranges)
    ranges.sort()
    merged: list[tuple[date, date]] = []
    for start, end in ranges:
        if merged and start <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(merged[-1][1], end))
        else:
            merged.append((start, end))

    days = sum((end - start).days for start, end in merged)
    return round(days / 365.25, 1), parsed_count


def match_experience(resume: ResumeStructured, required_years: int | None) -> ExperienceMatchResult:
    documented, ranges_used = compute_documented_years(resume)

    if required_years is None:
        score = min(100.0, documented / 5 * 100)
        note = "No explicit experience requirement stated in the job description."
        return ExperienceMatchResult(
            required_years=None, documented_years=documented, date_ranges_used=ranges_used,
            score=round(score, 1), meets_requirement=documented >= 2, note=note,
        )

    if documented >= required_years:
        return ExperienceMatchResult(
            required_years=required_years, documented_years=documented, date_ranges_used=ranges_used,
            score=100.0, meets_requirement=True,
            note=f"{documented} documented year(s) meet the {required_years}-year requirement.",
        )

    if documented == 0.0:
        return ExperienceMatchResult(
            required_years=required_years, documented_years=0.0, date_ranges_used=0,
            score=0.0, meets_requirement=False,
            note="No dated experience ranges could be parsed from the resume. "
                 "This is a documentation gap, not evidence of inexperience.",
        )

    ratio = documented / required_years
    score = ratio * 100
    if ratio < 0.7:
        score *= 0.85  # near-miss half-credit heuristic for clearly shortfalls
    return ExperienceMatchResult(
        required_years=required_years, documented_years=documented, date_ranges_used=ranges_used,
        score=round(min(score, 99.0), 1), meets_requirement=False,
        note=f"{documented} documented year(s) against a {required_years}-year requirement.",
    )
