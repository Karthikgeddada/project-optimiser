"""Conservative text cleanup that preserves skills, dates and structure."""

import re

_BULLET_RE = re.compile(r"^\s*[•◦▪●○*·–—\-]\s+")
_MULTI_SPACE = re.compile(r"[^\S\n]{2,}")
_CRLF = re.compile(r"\r\n?")
_NBSP = re.compile("\u00a0")
_DEHYPHENATE = re.compile(r"(\w)-\n(\w)")
_BLANK_LINES = re.compile(r"\n{3,}")


def clean_text(text: str) -> str:
    if not text:
        return ""
    text = _CRLF.sub("\n", text)
    text = _NBSP.sub(" ", text)
    text = _DEHYPHENATE.sub(r"\1\2", text)
    lines = [_MULTI_SPACE.sub(" ", _BULLET_RE.sub("- ", line.rstrip())).strip() for line in text.split("\n")]
    return _BLANK_LINES.sub("\n\n", "\n".join(lines)).strip()


def is_useful_text(text: str, min_chars: int = 120) -> bool:
    """False for scans, empty documents or corrupted encodings."""
    if not text:
        return False
    compact = re.sub(r"\s", "", text)
    letters = sum(ch.isalnum() for ch in compact)
    return len(compact) >= min_chars and letters / max(len(compact), 1) > 0.5
