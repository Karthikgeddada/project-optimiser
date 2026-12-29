"""Pipeline stage definitions with persisted progress percentages."""

STAGES: list[dict] = [
    {"key": "validating", "label": "Validating documents", "percent_at_completion": 10},
    {"key": "extracting", "label": "Extracting text", "percent_at_completion": 25},
    {"key": "structuring", "label": "Understanding documents", "percent_at_completion": 45},
    {"key": "matching", "label": "Matching skills and experience", "percent_at_completion": 65},
    {"key": "scoring", "label": "Scoring", "percent_at_completion": 75},
    {"key": "report", "label": "Writing the report", "percent_at_completion": 90},
    {"key": "validation", "label": "Validating and saving", "percent_at_completion": 100},
]

STAGE_KEYS = [s["key"] for s in STAGES]

QUEUED = {"percent": 0, "stageIndex": 0, "currentStage": "queued"}


def progress_for_stage(key: str) -> dict:
    index = STAGE_KEYS.index(key)
    return {
        "percent": STAGES[index]["percent_at_completion"],
        "stageIndex": index + 1,
        "currentStage": key,
    }


def stage_index_for(key: str) -> int:
    return STAGE_KEYS.index(key) if key in STAGE_KEYS else 0
