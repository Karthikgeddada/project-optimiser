"""Pydantic schemas for LLM-extracted structure. Absent info stays absent."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator


def _clean(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.strip()
    return value or None


class ExperienceEntry(BaseModel):
    job_title: str | None = None
    company: str | None = None
    start_date: str | None = None
    end_date: str | None = None
    summary: str | None = None
    technologies: list[str] = Field(default_factory=list)


class ProjectEntry(BaseModel):
    name: str | None = None
    description: str | None = None
    technologies: list[str] = Field(default_factory=list)


class EducationEntry(BaseModel):
    degree: str | None = None
    field: str | None = None
    institution: str | None = None
    year: str | None = None


class CertificationEntry(BaseModel):
    name: str | None = None
    issuer: str | None = None
    year: str | None = None


class ResumeStructured(BaseModel):
    candidate_name: str | None = None
    headline: str | None = None
    skills: list[str] = Field(default_factory=list)
    experience: list[ExperienceEntry] = Field(default_factory=list)
    projects: list[ProjectEntry] = Field(default_factory=list)
    education: list[EducationEntry] = Field(default_factory=list)
    certifications: list[CertificationEntry] = Field(default_factory=list)
    evidence_quotes: list[str] = Field(default_factory=list)

    @field_validator("candidate_name", "headline", mode="before")
    @classmethod
    def _clean_str(cls, v):
        return _clean(v)

    @field_validator("skills", mode="after")
    @classmethod
    def _dedupe_skills(cls, skills: list[str]) -> list[str]:
        seen: set[str] = set()
        out: list[str] = []
        for skill in skills:
            cleaned = skill.strip()
            if cleaned and cleaned.lower() not in seen:
                seen.add(cleaned.lower())
                out.append(cleaned)
        return out


class JobStructured(BaseModel):
    job_title: str | None = None
    company: str | None = None
    role_summary: str | None = None
    required_skills: list[str] = Field(default_factory=list)
    preferred_skills: list[str] = Field(default_factory=list)
    min_years_experience: int | None = None
    education_requirements: list[str] = Field(default_factory=list)
    responsibilities: list[str] = Field(default_factory=list)
    qualifications: list[str] = Field(default_factory=list)

    @field_validator("job_title", "company", "role_summary", mode="before")
    @classmethod
    def _clean_str(cls, v):
        return _clean(v)

    @field_validator("min_years_experience", mode="before")
    @classmethod
    def _clamp_years(cls, v):
        if v is None or v == "":
            return None
        try:
            years = int(v)
        except (TypeError, ValueError):
            return None
        return max(0, min(30, years))
