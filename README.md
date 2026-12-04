# AI Live Subtitle Generator

A local web application for real-time camera preview and live English captions. Speech audio is captured in the browser, streamed as mono 16 kHz PCM over a WebSocket, and transcribed by Faster-Whisper. English speech uses Whisper transcription; detected non-English speech uses its English translation task. Audio and video are not saved by this application.

The complete project workflow and report are available in [docs/AI_Live_Subtitle_Generator_Project_Report.pdf](docs/AI_Live_Subtitle_Generator_Project_Report.pdf).

## Architecture

```text
Browser camera ──────────────────────────────> live video preview
Browser microphone -> PCM chunks -> WebSocket -> FastAPI -> Faster-Whisper/VAD
                                              <- subtitle JSON <- language detect / English translation
                                                   transcript -> TXT / SRT download
```

```text
backend/
  app/
    main.py                  FastAPI app, model lifecycle, health and WebSocket routes
    config.py                Environment configuration
    api/routes.py            Health endpoint
    websocket/audio_stream.py PCM packet protocol, buffering and rolling-window inference
    services/speech_recognition.py Faster-Whisper inference
    services/transcription_manager.py Bounded off-loop inference submission
    services/audio_processing.py Resampling and preprocessing orchestration
    services/vad_service.py   Fast energy gate (model windows also use Silero VAD)
    services/translation.py  Language task selection
    utils/audio_utils.py     PCM decode, resampling, speech band-pass filtering
    utils/subtitle_utils.py  Text normalization and overlap/deduplication helpers
    models/subtitle.py       Pydantic packet and caption models
  tests/                     Backend utility tests
frontend/
  src/components/            Camera, captions, settings, transcript and device controls
  src/hooks/                  Camera, microphone and WebSocket lifecycle
  src/services/               Media device and WebSocket helpers
  src/pages/Dashboard.jsx     Responsive dashboard
  src/utils/                  PCM packet and TXT/SRT export utilities
  src/worklets/               AudioWorklet PCM capture processor
  tests/                      Vitest, React Testing Library, and Playwright checks
scripts/                      Separate backend/frontend launch helpers
start_project.bat             Windows setup and two-terminal launcher
DEVELOPMENT_PROGRESS.md       Commands, results, fixes and remaining manual checks
```

## Requirements

- Python 3.10 or newer. Python 3.11 is recommended.
- Node.js 20.19+ or 22.12+ and npm.
- A modern browser (Chrome, Edge, or Firefox) with camera and microphone permissions.
- About 2 GB of disk space for the default `small` model. Model downloads happen on first backend startup.
- GPU acceleration is optional. CPU runs with `int8`; CUDA users can set `WHISPER_DEVICE=cuda` and `WHISPER_COMPUTE_TYPE=float16` after installing a compatible CUDA/cuDNN runtime.

## Run locally

Open two terminals from the project directory.

### 1. Backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
Copy-Item .env.example .env
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

The first launch downloads the configured Faster-Whisper model. Wait for the model load to finish; the server exposes `http://127.0.0.1:8000/health` when running. Use `WHISPER_MODEL=base` for a lighter model or `medium` for a larger, usually more capable model. Model size, hardware and accents affect latency and recognition quality.

Before clicking **Start listening**, verify `http://127.0.0.1:8000/health` returns `{"status":"ok"}`. The first model load can take several minutes; the WebSocket will not accept sessions until startup completes.

### 2. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open the exact Local URL printed in the frontend terminal (normally `http://127.0.0.1:5173`). If that port is already occupied, Vite selects another port; use the new URL shown in that terminal. Grant camera and microphone permissions in the browser. Start the camera and listening independently. Pause keeps the session open while stopping audio capture; Stop finalizes the current audio buffer. Export controls produce UTF-8 TXT and SRT files with timestamps from the captured audio timeline.

For a remote backend, set `VITE_WS_URL=wss://your-host/ws/audio` in `frontend/.env.local` before starting Vite and set the backend `ALLOWED_ORIGINS` to the exact frontend origin. Camera and microphone access on deployed sites generally requires HTTPS. Do not expose the development server directly to the public internet.

## Deploy the live dashboard to Vercel

The React dashboard and FastAPI WebSocket backend use separate Vercel projects linked to this GitHub repository. This keeps the Vite static site and the Python function on their supported build roots.

1. Create a Vercel project for this repository with the root directory set to `backend`. Use the Python runtime (Python 3.12 or later). Set these Production and Preview environment variables:
   - `WHISPER_MODEL=base` (a smaller model than the local default to reduce serverless cold-start and memory costs)
   - `WHISPER_DEVICE=cpu`
   - `WHISPER_COMPUTE_TYPE=int8`
   - `ALLOWED_ORIGINS=https://<your-frontend-domain>`
2. Create a second Vercel project for the same repository with the root directory set to `frontend`. Add `VITE_WS_URL=wss://<your-backend-domain>/ws/audio` to Production and Preview, then deploy the `main` branch.
3. Open the frontend's HTTPS deployment, allow camera and microphone access, and start the camera and captions separately.

The backend project serves `/health` and `/ws/audio`. Vercel closes WebSocket connections when a function reaches its configured duration; the dashboard reconnects with bounded buffering, so a reconnect can briefly interrupt caption delivery. Vercel model instances are ephemeral, so the first connection after a cold start downloads and loads the configured model again. The Streamlit upload/recording interface remains a local app; the Vercel deployment hosts the React live dashboard and its FastAPI backend.

## Configuration

Copy `backend/.env.example` to `backend/.env`. Main settings:

| Setting | Default | Description |
|---|---:|---|
| `WHISPER_MODEL` | `small` | Faster-Whisper multilingual model name or local model path |
| `WHISPER_DEVICE` | `cpu` | `cpu` or `cuda` |
| `WHISPER_COMPUTE_TYPE` | `int8` | CTranslate2 compute mode; commonly `float16` with CUDA |
| `SAMPLE_RATE` | `16000` | Backend processing rate in Hz |
| `CHUNK_SECONDS` | `4` | Inference window duration |
| `OVERLAP_SECONDS` | `0.8` | Context overlap between windows |
| `VAD_MIN_SILENCE_MS` | `450` | Faster-Whisper Silero VAD silence threshold |
| `ALLOWED_ORIGINS` | local Vite origins | Comma-separated CORS allowlist |

The browser requests mono audio with echo cancellation, noise suppression and automatic gain control. The backend resamples and band-pass filters the audio, then uses Faster-Whisper's Silero VAD filter. Model confidence is a rough segment-level indicator derived from average log probability, not a calibrated word-level guarantee. The application does not claim perfect accuracy.

## Windows one-command startup

Run `start_project.bat` from File Explorer or Command Prompt. It checks Python/Node, creates `backend\.venv` if needed, installs backend requirements, copies `.env.example` when no backend `.env` exists, installs frontend packages when missing, and opens separate backend and frontend terminals. The first start downloads the model configured in `backend\.env`.

For manual starts, `scripts\start_backend.bat` and `scripts\start_frontend.bat` run each service independently after setup. If using pnpm, use the included workspace/lockfile. Vite ignores the local pnpm content cache so its file watcher does not scan that cache.

## Troubleshooting

- **Model download/startup fails:** confirm network access to Hugging Face, check the `WHISPER_MODEL` name and free disk space, then restart the backend. CPU mode defaults to `int8`.
- **GPU model fails to load:** switch `WHISPER_DEVICE=cpu` and `WHISPER_COMPUTE_TYPE=int8`; CUDA requires a matching CTranslate2/CUDA/cuDNN setup.
- **Browser says camera/microphone unavailable:** use `http://localhost` or HTTPS, check browser site permissions, reconnect the device, and reload. Denying one device does not prevent using the other.
- **WebSocket shows disconnected:** start the backend, allow the local port `8000`, check `ALLOWED_ORIGINS` and `VITE_WS_URL`, then start listening again. Active sessions reconnect with bounded audio buffering; packets older than the queue cap are dropped with a warning.
- **Captions arrive slowly:** smaller models are faster on CPU. Model inference is serialized, and a full bounded queue reports a busy message rather than growing without limit.
- **Frontend uses a busy port:** stop the process already bound to `5173`, or change the Vite port and the matching WebSocket/browser-test URLs.

## Manual camera and microphone check

1. Start both services and open `http://127.0.0.1:5173` in Edge or Chrome.
2. Click **Start camera** and grant camera access in the browser prompt. Confirm the preview is live; stop it and verify the camera indicator turns off.
3. Click **Start listening** and grant microphone access. Speak one English phrase and confirm a provisional caption appears, then becomes a finalized transcript row.
4. Pause, speak while paused, resume, and verify paused speech was not captured. Stop and confirm the microphone activity stops and the final buffered words are processed.
5. Speak Telugu or Hindi and have a fluent speaker confirm the English meaning; download TXT and SRT and check their text and timestamps.
6. Try camera and microphone independently. To check denial handling, deny one device in the browser prompt/site settings and confirm its error is clear while the other device can still be used.

Do not use real participants' recordings for an accuracy report without consent and a verified reference transcript.

## Checks and tests

```powershell
cd backend
python -m pip install -r requirements-dev.txt
python -m pytest -q
python -m unittest discover -s tests -v
```

```powershell
cd frontend
npm install
npm test
npm run lint
npm run build
npm run test:e2e
```

Automated checks cover PCM decoding/resampling, VAD gating, bounded inference capacity, audio packet layout, caption partial/final presentation, settings, exports, and backend utilities. The Playwright check requires Microsoft Edge on Windows (or adjust `playwright.config.js` to an installed Chromium channel). Physical camera/mic checks require browser permission and connected devices. For measured WER, prepare consented recordings and verified English references in a CSV (`wav,reference_english,language`) and run `python tests/evaluate_accuracy.py path\to\manifest.csv` from `backend`. The evaluator prints each audio name, expected language, English reference, prediction, latency and WER. Include representative English, Telugu, Hindi, noise, varied speaking rates, pauses, long-form speech and accents. Translation meaning still needs a fluent reviewer; no score is included until those measurements have actually been run.

## Privacy and deployment notes

- Camera video remains in the browser; the backend receives audio only.
- The server keeps audio in transient memory buffers and does not persist it.
- Stop releases browser microphone tracks and flushes the final buffer.
- Restrict network access, use HTTPS/WSS in deployment, configure a narrow CORS allowlist, and add authentication/rate limiting before exposing the service to multiple users.
- A single Faster-Whisper model worker serializes inference to keep model memory bounded. Multiple simultaneous sessions share that worker and may queue; production concurrency should be load-tested on the intended hardware.


## Streamlit audio interface

The Streamlit app records a short microphone clip or accepts an audio upload, then produces an English transcript with TXT and SRT downloads. It transcribes after recording or upload; use the React dashboard for continuous live captions.

Run these commands from PowerShell at the project root after initial setup:
    .\backend\.venv\Scripts\python.exe -m pip install -r .\backend\requirements-dev.txt
    .\backend\.venv\Scripts\python.exe -m streamlit run .\streamlit_app.py

The app loads its own Whisper model. On memory-limited machines, stop the FastAPI backend while using the Streamlit interface to avoid loading the model twice. Audio is held in memory and a temporary file while transcription runs; the temporary file is deleted afterward.
