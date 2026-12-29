import pytest

from app.ai.extraction.schemas import JobStructured, ResumeStructured
from app.ai.matching.education_matcher import EducationMatchResult, match_education
from app.ai.matching.experience_matcher import ExperienceMatchResult, match_experience
from app.ai.matching.project_matcher import ProjectMatchResult, match_projects
from app.ai.matching.skill_matcher import SkillMatchResult, match_skills
from app.ai.scoring.score_calculator import (
    ScoreResult, WEIGHTS, calculate_score, validate_weights,
)


def test_weights_sum_to_one():
    validate_weights()
    assert abs(sum(WEIGHTS.values()) - 1.0) < 1e-9


def _pipeline(resume, job, text):
    skills = match_skills(
        [(s, True) for s in job.required_skills] + [(s, False) for s in job.preferred_skills],
        resume, text)
    return (skills, match_experience(resume, job.min_years_experience),
            match_projects(resume, job), match_education(resume, job))


def test_strong_match_scores_high():
    resume = ResumeStructured(
        skills=["Python", "FastAPI", "PostgreSQL", "Docker", "AWS"],
        experience=[{"start_date": "Jan 2018", "end_date": "present"}],
        projects=[{"name": "API", "description": "FastAPI REST service with PostgreSQL and Docker."}],
        education=[{"degree": "Bachelor", "field": "Computer Science"}],
    )
    job = JobStructured(
        required_skills=["Python", "FastAPI", "PostgreSQL"],
        preferred_skills=["Docker", "AWS"], min_years_experience=3,
        education_requirements=["Bachelor degree in Computer Science"],
        responsibilities=["Build REST APIs with FastAPI and PostgreSQL"],
    )
    skills, exp, proj, edu = _pipeline(
        resume, job, "FastAPI REST service with PostgreSQL and Docker. Python APIs.")
    result = calculate_score(skill_results=skills, experience_result=exp,
                             project_result=proj, education_result=edu)
    assert isinstance(result, ScoreResult)
    assert 85 <= result.overall <= 100
    assert result.breakdown.requiredSkills == 100.0


def test_no_evidence_scores_zero_not_positive():
    resume = ResumeStructured(skills=[])
    job = JobStructured(required_skills=["Kubernetes", "Rust"])
    skills, exp, proj, edu = _pipeline(resume, job, "unrelated text")
    result = calculate_score(skill_results=skills, experience_result=exp,
                             project_result=proj, education_result=edu)
    assert result.breakdown.requiredSkills == 0.0 and result.overall <= 40


def test_related_skills_earn_half_credit():
    result = calculate_score(
        skill_results=[SkillMatchResult(skill="PostgreSQL", required=True, status="related")],
        experience_result=ExperienceMatchResult(required_years=2, documented_years=2,
            date_ranges_used=1, score=100.0, meets_requirement=True, note=""),
        project_result=ProjectMatchResult(score=0.0, project_count=0, best_project=None,
            best_similarity=0.0, note=""),
        education_result=EducationMatchResult(score=0.0, required=[], documented=[], note=""),
    )
    assert result.breakdown.requiredSkills == 50.0


def test_out_of_range_scores_rejected():
    with pytest.raises(Exception):
        ScoreResult(overall=150.0,
                    breakdown={"requiredSkills": 0, "preferredSkills": 0,
                               "relevantExperience": 0, "projectRelevance": 0, "education": 0},
                    weights=WEIGHTS, interpretation="x", methodology_note="y")
