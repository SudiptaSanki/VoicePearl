# Legacy backend prototype

`main.py` is the original Gemini-based voice chat experiment that lived at the
repository root before Voice Pearl became a static reader.

It is **not** part of the deployed app and nothing in `src/` imports it. It is
kept here for reference only. The current reader needs no Python, no Gemini key,
and no server.

The prototype used `websockets`, `speech_recognition`, `gTTS`, `pygame`, and
`google-generativeai`. If you ever want to run it, create your own virtual
environment, install those packages, and provide a `GEMINI_API_KEY` in a local
`.env` file. Never commit that file.
