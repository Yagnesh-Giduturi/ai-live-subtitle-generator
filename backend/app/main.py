from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.config import get_settings
from app.services.speech_recognition import SpeechRecognizer
from app.services.transcription_manager import TranscriptionManager
from app.websocket.audio_stream import serve_audio

logging.basicConfig(level=logging.INFO)
settings = get_settings()
recognizer = SpeechRecognizer(settings)
transcription_manager = TranscriptionManager(recognizer.executor, settings.max_pending_transcriptions)


@asynccontextmanager
async def lifespan(_: FastAPI):
    try:
        recognizer.load()
    except Exception:
        logging.exception("Unable to load Faster-Whisper model; check model name, device and available memory")
        raise
    yield
    recognizer.close()


app = FastAPI(title=settings.app_name, lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.origins,
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
app.include_router(router)


@app.websocket("/ws/audio")
async def audio_socket(websocket: WebSocket):
    await serve_audio(websocket, settings, recognizer, transcription_manager)

