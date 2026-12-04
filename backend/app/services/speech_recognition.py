import logging
import uuid
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from faster_whisper import WhisperModel

from app.config import Settings
from app.models.subtitle import SubtitleSegment
from app.services.translation import task_for_language
from app.utils.subtitle_utils import normalize_text

logger = logging.getLogger(__name__)


class SpeechRecognizer:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.model: WhisperModel | None = None
        self.executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="whisper")

    def load(self) -> None:
        logger.info("Loading Faster-Whisper model %s on %s", self.settings.whisper_model, self.settings.whisper_device)
        self.model = WhisperModel(self.settings.whisper_model, device=self.settings.whisper_device,
                                  compute_type=self.settings.whisper_compute_type)

    def close(self) -> None:
        self.executor.shutdown(wait=False, cancel_futures=True)

    def transcribe_sync(self, audio: np.ndarray, offset: float, final: bool) -> dict:
        if self.model is None:
            raise RuntimeError("Speech model is not loaded")
        segments, info = self.model.transcribe(
            audio, language=None, task="transcribe", beam_size=3, vad_filter=True,
            vad_parameters={"min_silence_duration_ms": self.settings.vad_min_silence_ms},
            condition_on_previous_text=False, word_timestamps=False,
        )
        detected = info.language
        translated = task_for_language(detected) == "translate"
        if translated:
            # Whisper's multilingual translate task produces English. Run it only
            # when the initial language detection says the input is not English.
            segments, _ = self.model.transcribe(
                audio, language=detected, task="translate", beam_size=3, vad_filter=True,
                vad_parameters={"min_silence_duration_ms": self.settings.vad_min_silence_ms},
                condition_on_previous_text=False, word_timestamps=False,
            )
        text_parts, start, end, logprobs = [], None, 0.0, []
        for segment in segments:
            text = normalize_text(segment.text)
            if text:
                text_parts.append(text)
                start = segment.start if start is None else min(start, segment.start)
                end = max(end, segment.end)
                logprobs.append(getattr(segment, "avg_logprob", 0.0))
        text = normalize_text(" ".join(text_parts))
        confidence = None if not logprobs else max(0.0, min(1.0, float(np.exp(np.mean(logprobs)))))
        return {
            "text": text,
            "language": detected,
            "translated": translated,
            "confidence": confidence,
            "segment": None if not text else SubtitleSegment(
                id=str(uuid.uuid4()), start=offset + (start or 0.0), end=offset + end,
                text=text, language=detected, is_final=final, confidence=confidence,
            ).model_dump(),
        }

