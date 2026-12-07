# Chanikya AI Worker (`services/ai-worker`)

Permissive, closed-source-safe local AI + voice + ethical structured-extraction sidecar.

## Licence Compliance (Zero GPL)
- **LLM Runtime:** `llama.cpp` (**MIT**) — OpenAI-compatible HTTP server on `127.0.0.1:8081`.
- **Reasoning SLM:** Microsoft `Phi-4-mini-instruct` (3.8B, **MIT**) or `Qwen` Apache-2.0 compact variants (`Q4_K_M` GGUF, ~1.3–2.5 GB RAM).
- **Speech-to-Text (*Vāk* Listen):** `whisper.cpp` / `faster-whisper` (**MIT**, 99+ languages).
- **Text-to-Speech (*Vāk* Talk Back):** `Kokoro-82M` (**Apache-2.0**, `< 2 GB` RAM, CPU `RTF ~0.50`). *(Piper TTS is excluded due to GPLv3 `espeak-ng` dependencies.)*

## Running Local LLM Sidecar
1. Start `llama-server` (`llama.cpp` MIT) with your quantized GGUF model on port `8081`:
   ```bash
   llama-server -m phi-4-mini-instruct-q4_k_m.gguf --host 127.0.0.1 --port 8081 -c 8192
   ```
2. Export `BUDDHI_LLM_URL=http://127.0.0.1:8081` before starting `uvicorn api.main:app`.
3. `POST /api/v1/buddhi/ask` automatically switches from deterministic grounded synthesis to multi-turn neural generation grounded strictly in verified Postgres/Meilisearch/Gurukul facts.
