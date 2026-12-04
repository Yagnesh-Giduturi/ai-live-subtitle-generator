import unittest
from concurrent.futures import ThreadPoolExecutor

import numpy as np

from app.config import Settings
from app.services.audio_processing import prepare_audio
from app.services.transcription_manager import TranscriptionManager
from app.services.vad_service import has_speech_energy


class AudioServiceTests(unittest.TestCase):
    def test_vad_energy_gate_rejects_silence_and_accepts_voice_level(self):
        self.assertFalse(has_speech_energy(np.zeros(16000, dtype=np.float32)))
        self.assertTrue(has_speech_energy(np.full(16000, .1, dtype=np.float32)))

    def test_audio_processing_resamples_to_configured_model_rate(self):
        settings = Settings(sample_rate=16000)
        result = prepare_audio(np.zeros(48000, dtype=np.float32), 48000, settings)
        self.assertEqual(result.shape, (16000,))

    def test_inference_manager_bounds_pending_jobs(self):
        with ThreadPoolExecutor(max_workers=1) as executor:
            manager = TranscriptionManager(executor, max_pending=2)
            self.assertTrue(manager.slots.acquire(blocking=False))
            self.assertTrue(manager.slots.acquire(blocking=False))
            self.assertFalse(manager.slots.acquire(blocking=False))
            manager.slots.release(); manager.slots.release()


if __name__ == "__main__":
    unittest.main()
