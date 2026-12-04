# Development progress

## Completed

- Built the React/Vite dashboard with camera and microphone device selection, live preview, captions, transcript, settings, clearing, duration, statuses, and TXT/SRT download.
- Added AudioWorklet PCM capture with a ScriptProcessor fallback, explicit 16 kHz PCM16 packet headers, final-buffer flushing, microphone cleanup, bounded WebSocket buffering, and reconnect backoff.
- Built the FastAPI/Faster-Whisper backend with one model instance, CPU/GPU configuration, automatic language detection, English transcription or Whisper translation, preprocessing, VAD, overlapping windows, partial/final events, bounded inference submission, timestamping and payload validation.
- Added WER evaluation from a labeled CSV and a 15-case physical-device/accuracy acceptance plan.
- Added the Windows launcher and separate backend/frontend scripts, setup documentation, troubleshooting and local privacy guidance.
- Added a React error boundary that displays render failures instead of leaving a blank dashboard, and corrected the launcher guidance to use Vite's actual URL when the default port is occupied.
- Updated development WebSocket routing to use IPv4 loopback consistently with Uvicorn, included the health URL in connection errors, and kept the backend terminal open so model-load/startup errors remain visible.
- Added frontend React Testing Library/Vitest tests, a Playwright browser test, ESLint configuration, and Python/Pytest checks.

## Commands executed and observed results

| Command/action | Result |
|---|---|
| `python -m pip install -r backend/requirements.txt` | Passed in the project environment; Faster-Whisper 1.2.1 and CPU dependencies installed. |
| `frontend` dependency installation with pnpm | Passed; frontend dependencies and lockfile installed. |
| Faster-Whisper `tiny` model load on CPU | Passed. |
| `SpeechRecognizer.transcribe_sync()` on two seconds of actual synthetic silence | Returned `segment=None`; no caption was fabricated. |
| `python -m pytest -q` | 14 passed. |
| `python -m unittest discover -s tests -v` | 14 passed. |
| `vitest run --exclude tests/e2e/**` | 12 passed (3 files, final run). |
| ESLint over `frontend/src` and `frontend/tests` | Passed with no diagnostics. |
| Vite production build | Passed. |
| `start_project.bat` | Ran setup, created `backend/.venv`, installed dependencies, and started the backend/frontend commands. |
| `GET http://127.0.0.1:8000/health` | Returned HTTP 200 with `{"status":"ok"}`. |
| Direct Vite GET `/` after cache fix | Returned HTTP 200 and the application HTML. |

## Errors found and fixes

- Fixed the Playwright test's missing `baseURL` after the first browser run reported `Cannot navigate to invalid URL`.
- Removed the remote Google Fonts import so startup does not wait on an external font service.
- Vite selects the next free port when 5173 is already occupied; the launcher previously printed a fixed 5173 URL. It now directs users to the active URL in the frontend terminal, and the README documents this behavior.
- Added a top-level React error boundary so a render-time frontend failure shows its message and a reload action rather than a blank page.
- The backend reports ready only after its Faster-Whisper model loads. Startup instructions now require a successful `/health` response before listening, and the launcher keeps backend startup diagnostics visible.
- Vite initially accepted connections but did not respond while watching the 13,085-file local `.pnpm-store`. Removed that generated cache and added it (plus backend/log/test data) to Vite watcher exclusions. The direct Vite HTTP request then returned 200.
- Fixed ESLint JSX parsing and JSX import usage by configuring JSX parsing and the React ESLint plugin.
- Fixed a semaphore accounting bug in `TranscriptionManager.run` so capacity is released after successful work and only released after native inference completes when the awaiting client is cancelled.
- Added a flush message to the AudioWorklet so its final sub-chunk is delivered before Stop finalizes the backend buffer.

## Remaining and blocked checks

- **Playwright browser test: blocked after the Vite watcher fix.** The earlier attempts timed out while Vite was stalled by the package cache. A rerun requiring elevated local browser/network access was rejected because the environment hit its automatic approval usage limit; the subsequent native browser inspection also timed out waiting for computer-use approval. I did not bypass those gates. The Playwright test remains in `frontend/tests/e2e/dashboard.spec.js` for a normal Windows run.
- **Physical camera/microphone and permission-denial workflows: not run.** They require browser access to real devices and an explicit user permission action. Manual steps are in `backend/tests/ACCEPTANCE.md`.
- **English/Telugu/Hindi accuracy and WER: not measured.** No labeled recordings were supplied. Use `backend/tests/evaluate_accuracy.py` with consented recordings and verified English references; no accuracy percentage is claimed.
- **Full audio WebSocket/model speech integration: not independently verified with spoken samples.** The API health endpoint, model loading, VAD silence result, protocol utilities and unit/component tests were verified; real speech requires test recordings and the browser microphone.
