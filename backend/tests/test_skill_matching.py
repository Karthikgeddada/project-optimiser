from app.ai.extraction.schemas import ResumeStructured
from app.ai.matching.skill_matcher import match_skills


RESUME = ResumeStructured(
    candidate_name="Jane",
    skills=["SQL", "React", "Python"],
    experience=[{"job_title": "Engineer", "summary":
                 "Built dashboards in React and wrote SQL queries daily."}],
    projects=[{"name": "Shop", "description": "Vue storefront with Python API."}],
)
TEXT = "Built dashboards in React and wrote SQL queries daily. Vue storefront with Python API."


def _statuses(skills):
    return {r.skill: r.status for r in match_skills([(s, True) for s in skills], RESUME, TEXT)}


def test_exact_and_synonym_match():
    assert _statuses(["SQL"])["SQL"] == "demonstrated"
    assert _statuses(["React"])["React"] == "demonstrated"
    assert _statuses(["ReactJS"])["ReactJS"] == "demonstrated"  # synonym


def test_sql_is_not_postgresql():
    assert _statuses(["PostgreSQL"])["PostgreSQL"] in {"related", "not_demonstrated"}


def test_react_is_not_nextjs():
    assert _statuses(["Next.js"])["Next.js"] != "demonstrated"


def test_python_is_not_django():
    assert _statuses(["Django"])["Django"] != "demonstrated"


def test_related_technology_is_related_not_demonstrated():
    # Vue storefront experience is curated as related to the React family.
    assert _statuses(["Angular"])["Angular"] == "related"


def test_missing_skill_is_not_demonstrated_without_evidence():
    r = match_skills([("Kafka", True)], RESUME, TEXT)[0]
    assert r.status == "not_demonstrated" and r.evidence is None
