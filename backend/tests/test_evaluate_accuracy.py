import unittest

from evaluate_accuracy import edit_distance, words


class AccuracyMetricTests(unittest.TestCase):
    def test_word_tokenization_ignores_case_and_punctuation(self):
        self.assertEqual(words("Hello, world!"), ["hello", "world"])

    def test_word_error_count(self):
        self.assertEqual(edit_distance(["the", "cat", "sat"], ["the", "dog", "sat"]), 1)


if __name__ == "__main__":
    unittest.main()
