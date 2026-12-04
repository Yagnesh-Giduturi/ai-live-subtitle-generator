import numpy as np


def pcm16_to_float32(payload: bytes) -> np.ndarray:
    if not payload or len(payload) % 2:
        raise ValueError("Audio packet must contain non-empty 16-bit PCM samples")
    return np.frombuffer(payload, dtype="<i2").astype(np.float32) / 32768.0


def _spectral_filter(audio: np.ndarray, sample_rate: int, low_hz: float, high_hz: float) -> np.ndarray:
    """Apply a light FFT band-pass filter without a large signal-processing dependency."""
    padding = min(len(audio) - 1, max(1, round(sample_rate * 0.02)))
    padded = np.pad(audio, (padding, padding), mode="reflect")
    spectrum = np.fft.rfft(padded)
    frequencies = np.fft.rfftfreq(len(padded), d=1.0 / sample_rate)
    spectrum[(frequencies < low_hz) | (frequencies > high_hz)] = 0
    filtered = np.fft.irfft(spectrum, n=len(padded))[padding:-padding]
    return filtered.astype(np.float32)


def _resample_linear(audio: np.ndarray, source_rate: int, target_rate: int) -> np.ndarray:
    """Resample mono audio to an exact target length using vectorized interpolation."""
    target_length = max(1, round(len(audio) * target_rate / source_rate))
    positions = np.arange(target_length, dtype=np.float64) * source_rate / target_rate
    positions = np.minimum(positions, len(audio) - 1)
    left = positions.astype(np.intp)
    right = np.minimum(left + 1, len(audio) - 1)
    fraction = (positions - left).astype(np.float32)
    return audio[left] + (audio[right] - audio[left]) * fraction


def preprocess_audio(audio: np.ndarray, source_rate: int, target_rate: int = 16000) -> np.ndarray:
    if audio.ndim != 1 or not np.isfinite(audio).all():
        raise ValueError("Audio must be a finite mono signal")
    if source_rate != target_rate:
        if source_rate > target_rate and len(audio) > source_rate * 0.2:
            # Filter above the destination Nyquist frequency before downsampling.
            audio = _spectral_filter(audio, source_rate, 0, min(7600, target_rate * 0.45))
        audio = _resample_linear(audio, source_rate, target_rate).astype(np.float32)
    if len(audio) > target_rate * 0.2:
        audio = _spectral_filter(audio, target_rate, 80, min(7600, target_rate * 0.45))
    peak = float(np.max(np.abs(audio))) if len(audio) else 0.0
    if peak > 1.0:
        audio = audio / peak
    return np.ascontiguousarray(audio, dtype=np.float32)

