import numpy as np


def has_speech_energy(samples: np.ndarray, threshold: float = 0.008) -> bool:
    """Cheap energy gate before inference; Faster-Whisper applies Silero VAD inside each window."""
    return bool(samples.size and float(np.sqrt(np.mean(np.square(samples, dtype=np.float64)))) >= threshold)
