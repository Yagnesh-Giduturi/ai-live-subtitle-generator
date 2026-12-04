# End-to-end acceptance checks

These checks require the app to be running in a browser with a selected model and, for accuracy checks, consented recording/reference pairs. Do not report recognition accuracy until the reference set has been evaluated.

| # | Scenario | Pass condition / measurement |
|---|---|---|
| 1 | English speech | English is transcribed, not routed through translation; compare output to verified text using WER. |
| 2 | Telugu to English | Detected input is Telugu and output is English; bilingual reviewer checks meaning. |
| 3 | Hindi to English | Detected input is Hindi and output is English; bilingual reviewer checks meaning. |
| 4 | Noisy room | Captions remain usable; record WER and dropped/missed phrases at the measured noise level. |
| 5 | Slow speech | Words and sentence boundaries are retained; compare WER and caption delay. |
| 6 | Fast speech | Compare WER and check the rolling overlap for repeated or omitted phrases. |
| 7 | Consecutive sentences | Confirm punctuation and no repeated overlap words. |
| 8 | Long pauses | VAD suppresses silence and later speech continues in the same transcript. |
| 9 | Microphone disconnect | Browser reports capture failure; after reconnect, starting the mic streams again. |
| 10 | Camera permission denied | Camera preview remains unavailable and a clear permission error is shown; mic remains independently controllable. |
| 11 | WebSocket disconnect | Connection state changes to offline/error; restarting the mic establishes a new socket. |
| 12 | Long recording | Run at least 60 minutes on target hardware; inspect memory, latency, offsets and missing/duplicate words. |
| 13 | Repeated overlap | Check `test_utils.py` overlap/deduplication cases and review rolling-window output. |
| 14 | TXT download | Verify UTF-8 sentence text matches finalized captions. |
| 15 | SRT download | Verify sequential numbering, actual audio offsets and parseable SRT timestamps. |

For every speech sample, store only a local identifier, language, reference transcript, model/device settings, real-time latency and WER. Translation review should be done by a fluent reviewer; a source/reference WER is not meaningful after translation changes the wording.
