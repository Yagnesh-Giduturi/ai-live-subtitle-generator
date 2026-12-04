from __future__ import annotations

import mimetypes
import sys
import tempfile
from pathlib import Path

import streamlit as st
from faster_whisper import WhisperModel

PROJECT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = PROJECT_DIR / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.config import Settings
from app.services.translation import task_for_language
from app.utils.subtitle_utils import normalize_text


def load_settings() -> Settings:
    return Settings(_env_file=BACKEND_DIR / ".env")


@st.cache_resource(show_spinner=False)
def load_model(model_name: str, device: str, compute_type: str) -> WhisperModel:
    return WhisperModel(model_name, device=device, compute_type=compute_type)


def format_srt_time(seconds: float) -> str:
    milliseconds = max(0, round(seconds * 1000))
    hours, milliseconds = divmod(milliseconds, 3_600_000)
    minutes, milliseconds = divmod(milliseconds, 60_000)
    whole_seconds, milliseconds = divmod(milliseconds, 1000)
    return f"{hours:02}:{minutes:02}:{whole_seconds:02},{milliseconds:03}"


def make_srt(rows: list[dict[str, float | str]]) -> str:
    blocks = []
    for index, row in enumerate(rows, start=1):
        start = format_srt_time(float(row["start"]))
        end = format_srt_time(max(float(row["end"]), float(row["start"]) + 0.2))
        blocks.append(f"{index}\n{start} --> {end}\n{row['text']}")
    return "\n\n".join(blocks) + ("\n" if blocks else "")


def transcribe_audio(model: WhisperModel, path: str, settings: Settings) -> tuple[str, bool, list[dict]]:
    options = {
        "beam_size": 3,
        "vad_filter": True,
        "vad_parameters": {"min_silence_duration_ms": settings.vad_min_silence_ms},
        "condition_on_previous_text": False,
        "word_timestamps": False,
    }
    segments, info = model.transcribe(path, language=None, task="transcribe", **options)
    language = info.language or "unknown"
    translated = task_for_language(language) == "translate"
    if translated:
        segments, _ = model.transcribe(path, language=language, task="translate", **options)

    rows = []
    for segment in segments:
        text = normalize_text(segment.text)
        if text:
            rows.append({"start": float(segment.start), "end": float(segment.end), "text": text})
    return language, translated, rows


def main() -> None:
    st.set_page_config(page_title="AI Live Subtitle Generator", page_icon="🎙️", layout="centered")
    st.title("AI Live Subtitle Generator")
    st.caption("Record a short clip or upload audio. The Streamlit interface transcribes after recording; use the React dashboard for continuous live captions.")

    try:
        settings = load_settings()
    except Exception as error:
        st.error(f"Could not read backend settings: {error}")
        st.stop()

    with st.sidebar:
        st.header("Transcription settings")
        model_name = st.selectbox("Whisper model", ["tiny", "base", "small", "medium"], index=2)
        st.caption(f"Device: {settings.whisper_device} · Compute: {settings.whisper_compute_type}")
        st.info("The model downloads on first use. Smaller models load faster on CPU.")

    source = st.radio("Audio source", ["Record from microphone", "Upload audio"], horizontal=True)
    audio_file = None
    if source == "Record from microphone":
        audio_file = st.audio_input("Record a speech clip")
        suffix = ".wav"
        file_name = "recording.wav"
        mime_type = "audio/wav"
    else:
        audio_file = st.file_uploader(
            "Choose an audio clip",
            type=["wav", "mp3", "m4a", "mp4", "webm", "ogg", "flac"],
        )
        suffix = Path(audio_file.name).suffix.lower() if audio_file else ".wav"
        file_name = Path(audio_file.name).name if audio_file else "audio.wav"
        mime_type = (audio_file.type if audio_file else None) or mimetypes.guess_type(file_name)[0] or "audio/wav"

    if audio_file is not None:
        st.audio(audio_file.getvalue(), format=mime_type)
        if st.button("Transcribe clip", type="primary"):
            temp_path = None
            try:
                model = load_model(model_name, settings.whisper_device, settings.whisper_compute_type)
                with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as temporary_audio:
                    temporary_audio.write(audio_file.getvalue())
                    temp_path = temporary_audio.name
                with st.spinner("Transcribing audio…"):
                    language, translated, rows = transcribe_audio(model, temp_path, settings)
                st.session_state["streamlit_transcript"] = {
                    "source_name": file_name,
                    "language": language,
                    "translated": translated,
                    "rows": rows,
                }
            except Exception as error:
                st.error(f"Transcription failed: {error}")
            finally:
                if temp_path:
                    Path(temp_path).unlink(missing_ok=True)

    result = st.session_state.get("streamlit_transcript")
    if result:
        st.subheader("English transcript")
        label = f"Detected language: {result['language']}"
        if result["translated"]:
            label += " · translated to English"
        st.caption(label)
        rows = result["rows"]
        if rows:
            st.write(" ".join(row["text"] for row in rows))
            plain_text = "\n".join(row["text"] for row in rows) + "\n"
            subtitle_text = make_srt(rows)
            left, right = st.columns(2)
            stem = Path(result["source_name"]).stem or "captions"
            left.download_button("Download TXT", plain_text, file_name=f"{stem}.txt", mime="text/plain")
            right.download_button("Download SRT", subtitle_text, file_name=f"{stem}.srt", mime="application/x-subrip")
            with st.expander("Timed captions"):
                for row in rows:
                    st.write(f"{format_srt_time(float(row['start']))}  {row['text']}")
        else:
            st.info("No speech was detected in this clip.")


if __name__ == "__main__":
    main()

