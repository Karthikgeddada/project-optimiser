from app.ai.extraction.schemas import ResumeStructured
from app.ai.matching.experience_matcher import compute_documented_years, match_experience


def test_overlapping_ranges_are_merged():
    r = ResumeStructured(experience=[
        {"start_date": "Jan 2020", "end_date": "Dec 2020"},
        {"start_date": "Jun 2020", "end_date": "Jun 2021"},
    ])
    years, n = compute_documented_years(r)
    assert n == 2
    assert 1.3 <= years <= 1.6


def test_undated_experience_is_zero_not_guessed():
    assert compute_documented_years(ResumeStructured(experience=[{"job_title": "Dev"}])) == (0.0, 0)


def test_meets_requirement():
    r = ResumeStructured(experience=[{"start_date": "Jan 2019", "end_date": "present"}])
    result = match_experience(r, 3)
    assert result.meets_requirement and result.score == 100.0


def test_shortfall_is_proportional_never_inflated():
    r = ResumeStructured(experience=[{"start_date": "Jan 2026", "end_date": "present"}])
    result = match_experience(r, 10)
    assert 0 < result.score < 40 and not result.meets_requirement


def test_no_dates_scores_zero_with_documentation_note():
    result = match_experience(ResumeStructured(), 5)
    assert result.score == 0.0 and "documentation gap" in result.note
