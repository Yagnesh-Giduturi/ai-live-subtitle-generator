import json
import logging
import struct

import numpy as np
from fastapi import WebSocket, WebSocketDisconnect

from app.config import Settings
from app.services.audio_processing import prepare_audio
from app.services.transcription_manager import ProcessingBusyError, TranscriptionManager
from app.services.vad_service import has_speech_energy
from app.services.speech_recognition import SpeechRecognizer
from app.utils.audio_utils import pcm16_to_float32
from app.utils.subtitle_utils import is_duplicate, normalize_text

logger = logging.getLogger(__name__)
HEADER = struct.Struct("!IId")  # sequence, sample rate, audio timeline offset


async def serve_audio(websocket: WebSocket, settings: Settings, recognizer: SpeechRecognizer,
                      manager: TranscriptionManager, accepted: bool = False) -> None:
    if not accepted:
        await websocket.accept()
    rate = settings.sample_rate
    audio = np.empty(0, dtype=np.float32)
    buffer_start = 0.0
    expected_sequence = 0
    last_final = ""
    quiet_samples = 0
    pending: dict | None = None
    stride = max(1, int((settings.chunk_seconds - settings.overlap_seconds) * rate))
    window = max(1, int(settings.chunk_seconds * rate))
    await websocket.send_json({"type": "ready", "sample_rate": rate, "chunk_seconds": settings.chunk_seconds})

    async def finalize(result: dict | None) -> None:
        nonlocal last_final
        if result is None:
            return
        text = normalize_text(result["text"])
        base = {"language": result["language"], "translated": result["translated"], "confidence": result["confidence"]}
        if not text:
            return
        if is_duplicate(text, last_final):
            return
        # Rolling context can repeat the tail of the preceding output.
        words, prev = text.split(), last_final.split()
        for count in range(min(12, len(words), len(prev)), 0, -1):
            if [w.casefold().strip(".,!?;:") for w in words[:count]] == [w.casefold().strip(".,!?;:") for w in prev[-count:]]:
                text = " ".join(words[count:])
                break
        text = normalize_text(text)
        if not text:
            return
        last_final = normalize_text(f"{last_final} {text}")
        segment = result["segment"]
        segment["text"] = text
        segment["is_final"] = True
        await websocket.send_json({"type": "subtitle", "segment": segment, **base})

    async def recognize(samples: np.ndarray, offset: float, final: bool) -> dict | None:
        if len(samples) < settings.min_speech_seconds * rate:
            return None
        if not has_speech_energy(samples):
            return None
        try:
            result = await manager.run(recognizer.transcribe_sync, samples, offset, final)
        except ProcessingBusyError:
            await websocket.send_json({"type": "error", "message": "The transcription server is busy. Wait briefly and try again."})
            return None
        except Exception:
            logger.exception("Transcription failed")
            await websocket.send_json({"type": "error", "message": "Speech processing failed. Check backend logs."})
            return None
        if not normalize_text(result["text"]):
            return None
        if final:
            await finalize(result)
            return None
        segment = result["segment"]
        segment["is_final"] = False
        await websocket.send_json({"type": "partial", "segment": segment,
                                   "language": result["language"], "translated": result["translated"],
                                   "confidence": result["confidence"]})
        return result

    try:
        while True:
            message = await websocket.receive()
            if message.get("type") == "websocket.disconnect":
                break
            if message.get("text") is not None:
                try:
                    command = json.loads(message["text"])
                except json.JSONDecodeError:
                    await websocket.send_json({"type": "error", "message": "Invalid control message."})
                    continue
                if command.get("type") == "stop":
                    if pending is not None:
                        await finalize(pending)
                        pending = None
                    if len(audio) >= settings.min_speech_seconds * rate:
                        samples = prepare_audio(audio, rate, settings)
                        await recognize(samples, buffer_start, True)
                    await websocket.send_json({"type": "stopped"})
                    audio = np.empty(0, dtype=np.float32)
                    continue
                if command.get("type") == "ping":
                    await websocket.send_json({"type": "pong"})
                continue
            packet = message.get("bytes")
            if not packet or len(packet) <= HEADER.size:
                await websocket.send_json({"type": "error", "message": "Audio packet is empty or malformed."})
                continue
            sequence, packet_rate, start_time = HEADER.unpack(packet[:HEADER.size])
            if packet_rate < 8000 or packet_rate > 96000:
                await websocket.send_json({"type": "error", "message": "Unsupported audio sample rate."})
                continue
            if len(packet) > HEADER.size + packet_rate * 4:
                await websocket.send_json({"type": "error", "message": "Audio packet exceeds the 2-second size limit."})
                continue
            if sequence != expected_sequence:
                await websocket.send_json({"type": "warning", "message": f"Audio packet gap: expected {expected_sequence}, received {sequence}."})
            expected_sequence = sequence + 1
            rate = packet_rate
            chunk = pcm16_to_float32(packet[HEADER.size:])
            if not len(audio):
                buffer_start = start_time
            audio = np.concatenate((audio, chunk))
            quiet_samples = quiet_samples + len(chunk) if float(np.sqrt(np.mean(chunk * chunk))) < 0.008 else 0
            while len(audio) >= window:
                raw = audio[:window]
                processed = prepare_audio(raw, rate, settings)
                if pending is not None:
                    await finalize(pending)
                pending = await recognize(processed, buffer_start, False)
                consumed = min(stride, len(audio))
                audio = audio[consumed:]
                buffer_start += consumed / rate
            silence_limit = int(max(settings.vad_min_silence_ms, 700) * rate / 1000)
            if quiet_samples >= silence_limit:
                if pending is not None:
                    await finalize(pending)
                    pending = None
                if len(audio) >= settings.min_speech_seconds * rate:
                    processed = prepare_audio(audio, rate, settings)
                    await recognize(processed, buffer_start, True)
                audio = np.empty(0, dtype=np.float32)
                buffer_start = start_time + len(chunk) / rate
                quiet_samples = 0
    except WebSocketDisconnect:
        logger.info("Audio client disconnected")
    except Exception:
        logger.exception("Unexpected websocket failure")
        try:
            await websocket.close(code=1011)
        except Exception as close_error:
            logger.debug("WebSocket close after protocol failure also failed: %s", close_error)

