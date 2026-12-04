import re
from difflib import SequenceMatcher


def normalize_text(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def is_duplicate(candidate: str, previous: str) -> bool:
    a, b = normalize_text(candidate).casefold(), normalize_text(previous).casefold()
    if not a or not b:
        return False
    return a == b or (min(len(a), len(b)) > 18 and SequenceMatcher(None, a, b).ratio() > 0.9)


def merge_overlap(previous: str, incoming: str) -> str:
    """Remove a repeated word/phrase at the rolling-window boundary."""
    left, right = normalize_text(previous), normalize_text(incoming)
    a, b = left.split(), right.split()
    for count in range(min(len(a), len(b), 12), 0, -1):
        if [w.casefold().strip(".,!?;:") for w in a[-count:]] == [w.casefold().strip(".,!?;:") for w in b[:count]]:
            return " ".join(a + b[count:])
    return normalize_text(f"{left} {right}")

