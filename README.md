# CivicFlow
LLM civic complaint triage: React + FastAPI + LangChain (LCEL) + SQLite.

## Run (from this folder, internet needed for React and map files)
    ollama pull qwen2.5:3b
    pip install -r requirements.txt
    uvicorn app:app
Open http://127.0.0.1:8000. The staff key is printed in the terminal (or set ADMIN_KEY).

## Features
Complaint form, photo, voice (browser dependent), location, Malayalam/English citizen page, ticket tracking,
staff dashboard with filters, corrections, chart and map. Staff corrections are stored beside the model's
original answer (ai_category, ai_priority) so you can measure accuracy.

## Not included
PostgreSQL, user accounts, WebSockets (the dashboard refreshes every 4 s), photo AI, RAG, Telegram.
Voice uses the browser, not Whisper. Prototype only: not an emergency service.
