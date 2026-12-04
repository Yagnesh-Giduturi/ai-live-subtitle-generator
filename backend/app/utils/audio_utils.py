import numpy as np
from scipy.signal import butter, sosfiltfilt, resample_poly
from math import gcd


def pcm16_to_float32(payload: bytes) -> np.ndarray:
    if not payload or len(payload) % 2:
        raise ValueError("Audio packet must contain non-empty 16-bit PCM samples")
    return np.frombuffer(payload, dtype="<i2").astype(np.float32) / 32768.0


def preprocess_audio(audio: np.ndarray, source_rate: int, target_rate: int = 16000) -> np.ndarray:
    if audio.ndim != 1 or not np.isfinite(audio).all():
        raise ValueError("Audio must be a finite mono signal")
    if source_rate != target_rate:
        divisor = gcd(source_rate, target_rate)
        audio = resample_poly(audio, target_rate // divisor, source_rate // divisor).astype(np.float32)
    if len(audio) > target_rate * 0.2:
        sos = butter(2, [80, min(7600, target_rate * 0.45)], btype="bandpass", fs=target_rate, output="sos")
        audio = sosfiltfilt(sos, audio).astype(np.float32)
    peak = float(np.max(np.abs(audio))) if len(audio) else 0.0
    if peak > 1.0:
        audio = audio / peak
    return np.ascontiguousarray(audio, dtype=np.float32)

