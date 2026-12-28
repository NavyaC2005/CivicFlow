# CivicFlow: LLM-based civic complaint automation

**Problem:** Complaints about power, water, roads and waste arrive as free text and are sorted by hand.

**Flow:** complaint -> duplicate check -> queue -> LLM (category, priority, location, summary, reply)
-> danger-word override -> department routing -> live dashboard

## Run
1. Install Ollama (ollama.com), then: `ollama pull llama3.2`
2. `pip install -r requirements.txt`
3. `uvicorn app:app --reload`
4. Open http://127.0.0.1:8000

## Why it is efficient
- Submitting returns at once; the LLM runs in a background queue.
- Identical reports within 24 hours are counted, not reprocessed.
- A schema forces structured output; failures go to `needs_review`.

## Try
- Live wire fallen near Aluva bus stand
- Water pipe leaking at Kakkanad junction since morning
- Garbage not collected in our street for a week

## Limits
A prototype: it does not contact any department and is not an emergency service.
Danger words are a small list. No login. Check Malayalam output before relying on it.

## Extensions
Telegram input, similar-complaint matching with embeddings, map view, accuracy test on 100 labelled messages.
