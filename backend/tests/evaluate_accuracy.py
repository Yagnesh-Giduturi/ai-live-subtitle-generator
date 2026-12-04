"""Evaluate a consented audio/reference CSV without inventing test scores.

CSV columns: wav,reference_english[,language]
Run from backend: python tests/evaluate_accuracy.py path\to\manifest.csv
"""
import argparse
import csv
import re
import time
import unicodedata

from faster_whisper import WhisperModel
from faster_whisper.audio import decode_audio


def words(text: str) -> list[str]:
    normalized = unicodedata.normalize("NFKC", text).casefold()
    return re.findall(r"\w+", normalized, flags=re.UNICODE)


def edit_distance(reference: list[str], hypothesis: list[str]) -> int:
    previous = list(range(len(hypothesis) + 1))
    for i, ref in enumerate(reference, 1):
        current = [i]
        for j, hyp in enumerate(hypothesis, 1):
            current.append(min(current[-1] + 1, previous[j] + 1,
                               previous[j - 1] + (ref != hyp)))
        previous = current
    return previous[-1]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("manifest", help="CSV with wav, reference_english and optional language columns")
    parser.add_argument("--model", default="small")
    parser.add_argument("--device", default="cpu")
    parser.add_argument("--compute-type", default="int8")
    args = parser.parse_args()
    model = WhisperModel(args.model, device=args.device, compute_type=args.compute_type)
    errors = total_words = 0
    durations = []
    with open(args.manifest, newline="", encoding="utf-8-sig") as file:
        for row in csv.DictReader(file):
            audio = decode_audio(row["wav"], sampling_rate=16000)
            started = time.perf_counter()
            detected_segments, info = model.transcribe(audio, language=None,
                                                       task="transcribe", beam_size=3, vad_filter=True)
            source_text = " ".join(segment.text.strip() for segment in detected_segments)
            task = "transcribe" if info.language == "en" else "translate"
            if task == "translate":
                segments, _ = model.transcribe(audio, language=info.language, task="translate",
                                                beam_size=3, vad_filter=True)
                hypothesis = " ".join(segment.text.strip() for segment in segments)
            else:
                hypothesis = source_text
            durations.append(time.perf_counter() - started)
            reference_tokens, hypothesis_tokens = words(row["reference_english"]), words(hypothesis)
            errors += edit_distance(reference_tokens, hypothesis_tokens)
            total_words += len(reference_tokens)
            sample_errors = edit_distance(reference_tokens, hypothesis_tokens)
            print(f"Audio: {row['wav']} | detected={info.language} | expected={row.get('language') or 'not specified'} "
                  f"| task={task} | latency={durations[-1]:.2f}s | "
                  f"WER={sample_errors / max(1, len(reference_tokens)):.3f}")
            print(f"Reference: {row['reference_english']}")
            print(f"Predicted: {hypothesis.strip()}\n")
    if total_words == 0:
        raise SystemExit("No reference words found in the manifest.")
    print(f"Corpus WER: {errors / total_words:.4f} ({errors} word errors / {total_words} reference words)")
    print(f"Mean inference latency: {sum(durations) / len(durations):.2f}s over {len(durations)} recordings")


if __name__ == "__main__":
    main()
