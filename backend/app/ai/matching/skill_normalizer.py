"""Skill normalisation and curated synonym/related maps.

Design rules that keep matching honest:
- SQL alone is NOT mapped to PostgreSQL (knowing SQL does not mean knowing a product).
- React is NOT mapped to Next.js and Python is NOT mapped to Django.
- Related links are curated, conservative technology families only.
"""

from __future__ import annotations

import re

_SYNONYMS: dict[str, frozenset[str]] = {
    "postgresql": frozenset({"postgresql", "postgres", "psql", "pg"}),
    "javascript": frozenset({"javascript", "js", "ecmascript", "es6"}),
    "typescript": frozenset({"typescript", "ts"}),
    "react": frozenset({"react", "reactjs", "react.js", "react js"}),
    "nextjs": frozenset({"next.js", "nextjs", "next js"}),
    "nodejs": frozenset({"node.js", "nodejs", "node js", "node"}),
    "kubernetes": frozenset({"kubernetes", "k8s"}),
    "aws": frozenset({"aws", "amazon web services"}),
    "gcp": frozenset({"gcp", "google cloud"}),
    "azure": frozenset({"azure", "microsoft azure"}),
    "ci/cd": frozenset({"ci/cd", "cicd", "ci cd"}),
    "machine learning": frozenset({"machine learning", "ml"}),
    "nlp": frozenset({"nlp", "natural language processing"}),
    "etl": frozenset({"etl", "elt"}),
    "sql": frozenset({"sql"}),  # deliberately NOT linked to postgresql
    "python": frozenset({"python"}),
    "scikit-learn": frozenset({"scikit-learn", "scikitlearn", "sklearn"}),
}

_CANONICAL = {
    spelling: canonical
    for canonical, spellings in _SYNONYMS.items()
    for spelling in spellings
}

# Curated, conservative relatedness. These pairs share substantial overlap
# without implying equivalence.
_RELATED_PAIRS: list[tuple[str, str]] = [
    ("mysql", "postgresql"),
    ("sql server", "postgresql"),
    ("oracle", "postgresql"),
    ("mongodb", "postgresql"),
    ("vue", "react"),
    ("vue.js", "react"),
    ("angular", "react"),
    ("svelte", "react"),
    ("django", "fastapi"),
    ("flask", "fastapi"),
    ("java", "kotlin"),
    ("terraform", "pulumi"),
    ("docker", "kubernetes"),
    ("pytorch", "tensorflow"),
    ("airflow", "dagster"),
    ("snowflake", "bigquery"),
    ("ruby", "python"),
    ("golang", "rust"),
]

_RELATED: dict[str, set[str]] = {}
for a, b in _RELATED_PAIRS:
    _RELATED.setdefault(a, set()).add(b)
    _RELATED.setdefault(b, set()).add(a)

_CLEAN_RE = re.compile(r"[^a-z0-9+#.\s-]")


def normalise(skill: str) -> str:
    """Lowercase, strip punctuation noise and map to the canonical spelling."""
    cleaned = _CLEAN_RE.sub("", (skill or "").lower()).strip()
    cleaned = re.sub(r"\s+", " ", cleaned)
    return _CANONICAL.get(cleaned, cleaned)


def related_targets(skill: str) -> set[str]:
    """Curated related technologies for a skill (canonical keys)."""
    canonical = normalise(skill)
    return {t for t in _RELATED.get(canonical, set())}
