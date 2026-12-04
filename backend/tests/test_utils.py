import unittest

import numpy as np

from app.services.translation import task_for_language
from app.utils.audio_utils import pcm16_to_float32, preprocess_audio
from app.utils.subtitle_utils import is_duplicate, merge_overlap, normalize_text


class AudioUtilsTests(unittest.TestCase):
    def test_pcm16_decodes_little_endian(self):
        values = np.array([-32768, 0, 16384, 32767], dtype="<i2")
        decoded = pcm16_to_float32(values.tobytes())
        np.testing.assert_allclose(decoded, [-1, 0, .5, 32767 / 32768], atol=1e-5)

    def test_invalid_pcm_rejected(self):
        with self.assertRaises(ValueError):
            pcm16_to_float32(b"\x00")

    def test_resampling_preserves_signal_length_and_finite_values(self):
        source = np.sin(np.arange(48000, dtype=np.float32) * 2 * np.pi * 440 / 48000)
        result = preprocess_audio(source, 48000, 16000)
        self.assertEqual(len(result), 16000)
        self.assertTrue(np.isfinite(result).all())


class SubtitleUtilsTests(unittest.TestCase):
    def test_duplicate_detection(self):
        self.assertTrue(is_duplicate("A sentence that repeats here.", "A sentence that repeats here."))
        self.assertFalse(is_duplicate("A completely different thought.", "A sentence that repeats here."))

    def test_overlap_merge(self):
        self.assertEqual(merge_overlap("We are learning about machine", "about machine learning today."),
                         "We are learning about machine learning today.")

    def test_normalize_whitespace(self):
        self.assertEqual(normalize_text("  hello\n  there  "), "hello there")


class TranslationTaskTests(unittest.TestCase):
    def test_english_is_transcribed(self):
        self.assertEqual(task_for_language("en"), "transcribe")

    def test_non_english_is_translated(self):
        for language in ("te", "hi", "es", None):
            self.assertEqual(task_for_language(language), "translate")


if __name__ == "__main__":
    unittest.main()
