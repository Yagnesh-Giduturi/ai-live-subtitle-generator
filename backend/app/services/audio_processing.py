import numpy as np

from app.config import Settings
from app.utils.audio_utils import preprocess_audio


def prepare_audio(samples: np.ndarray, source_rate: int, settings: Settings) -> np.ndarray:
    """Convert captured PCM into finite, mono, model-rate float samples."""
    return preprocess_audio(samples, source_rate, settings.sample_rate)
