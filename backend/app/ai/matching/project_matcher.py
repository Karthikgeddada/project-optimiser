"""Project-to-job relevance via TF-IDF cosine similarity (with lexical fallback)."""

from __future__ import annotations

import re

from pydantic import BaseModel

from app.ai.extraction.schemas import JobStructured, ResumeStructured

_TOKEN_RE = re.compile(r"[a-z][a-z0-9+#.-]{1,}")


class ProjectMatchResult(BaseModel):
    score: float
    project_count: int
    best_project: str | None
    best_similarity: float
    note: str


def _tokenize(text: str) -> list[str]:
    return _TOKEN_RE.findall((text or "").lower())


def _lexical_overlap(a: str, b: str) -> float:
    ta, tb = set(_tokenize(a)), set(_tokenize(b))
    if not ta or not tb:
        return 0.0
    return len(ta & tb) / len(ta | tb)


def match_projects(resume: ResumeStructured, job: JobStructured) -> ProjectMatchResult:
    if not resume.projects:
        return ProjectMatchResult(
            score=0.0, project_count=0, best_project=None, best_similarity=0.0,
            note="No projects documented in the resume. This is a documentation gap, "
                 "not evidence the candidate has no relevant project work.",
        )

    job_text = " ".join(filter(None, [
        job.role_summary or "",
        " ".join(job.responsibilities or []),
        " ".join(job.required_skills or []),
        " ".join(job.preferred_skills or []),
    ]))

    try:
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.metrics.pairwise import cosine_similarity

        corpus = [job_text] + [
            " ".join(filter(None, [
                p.name or "", p.description or "", " ".join(p.technologies or []),
            ]))
            for p in resume.projects
        ]
        if len(corpus) > 1 and any(_tokenize(c) for c in corpus[1:]):
            vectorizer = TfidfVectorizer(ngram_range=(1, 2), stop_words="english")
            matrix = vectorizer.fit_transform(corpus)
            similarities = cosine_similarity(matrix[0:1], matrix[1:]).flatten()
            best_index = int(similarities.argmax())
            best = float(similarities[best_index])
        else:
            best_index = 0
            best = _lexical_overlap(job_text, _project_text(resume.projects[0]))
    except Exception:
        similarities = [_lexical_overlap(job_text, _project_text(p)) for p in resume.projects]
        best_index = max(range(len(similarities)), key=lambda i: similarities[i])
        best = similarities[best_index]

    # sqrt shrinks noisy small similarities so weak matches do not score high.
    score = round((best ** 0.5) * 100, 1)
    best_project = resume.projects[best_index].name or "Unnamed project"
    return ProjectMatchResult(
        score=score, project_count=len(resume.projects),
        best_project=best_project, best_similarity=round(best, 3),
        note=f"Closest documented project: {best_project}.",
    )


def _project_text(project) -> str:
    return " ".join(filter(None, [
        project.name or "", project.description or "", " ".join(project.technologies or []),
    ]))
