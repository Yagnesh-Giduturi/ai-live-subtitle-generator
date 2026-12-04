"""Language task selection for Whisper multilingual models."""


def task_for_language(language: str | None) -> str:
    """Transcribe English verbatim; translate all other detected languages to English."""
    return "transcribe" if (language or "").lower() == "en" else "translate"

