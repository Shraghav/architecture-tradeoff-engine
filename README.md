# Technical Trade-off & Decision Engine

A multi-agent architecture evaluation workbench built with **LangChain**, **DeepAgents** (`create_deep_agent`), and **LangGraph**. Given any comparison query across 2 or more technologies alongside company profile, it proposes weighted criteria, pauses for Human-in-the-Loop (HITL) approval for criteria & weights, runs isolated **Advocate** and **Skeptic** subagents in parallel, calculates weighted scores, outputs a structured `DecisionMatrix`, and delivers the final summary via Telegram.

---

## High-Level Flow

1. **Context & Guardrails**: User uploads a company profile `.txt` file in the UI and submits a trade-off question.
2. **HITL Criteria Approval**: The orchestrator drafts weighted criteria (100% total) into `/context/decision_brief.md` and pauses so the user can approve, edit names/weights, or reject.
3. **Parallel Subagents**: `advocate` (strengths) and `skeptic` (risks/hidden costs) run concurrently in isolated contexts against the approved brief.
4. **Scoring & Quality Gate**: Deterministic scoring (`calculate_weighted_score`) computes totals out of 10, an `@after_model` gate verifies trade-offs for every option, and `ModelFallbackMiddleware` handles rate limits across both orchestrator and subagents.
5. **Outputs & Alerts**: The UI unlocks the **Decision Matrix** (CSV/JSON export) and **Agent Reports** (`.md` export), while `send_telegram_message` sends the final summary via `StringSession`.

---

## Tech Stack

- **Backend**: Python `3.11`, `langchain`, `deepagents`, `langgraph`, `langgraph-cli[inmem]`, `pydantic`, `langfuse`, `telethon`, `python-dotenv`
- **Models company usage**: `langchain-google-genai`, `langchain-openrouter`
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, `@langchain/react` (`useStream`), AI Elements, shadcn/ui
- **State & Storage**: `StateBackend` + LangGraph API persistence (`.langgraph_api/core.sqlite`)

---

## Running & Deployment

### Local Development
- **Backend** (`decision-engine/backend`): `..\.venv\Scripts\langgraph.exe dev --port 2024`
- **Frontend** (`decision-engine/frontend`): `npm install && npm run dev`

### Cloud Deployment (Render + Cloudflare Pages)
- **Backend (Render Web Service)**: Build `pip install .`, Start `cd backend && langgraph dev --host 0.0.0.0 --port $PORT --no-browser`, add env vars from `.env.example` (including `TELEGRAM_SESSION_STRING` generated via `backend/telegram_session_check.ipynb`).
- **Frontend (Cloudflare Pages)**: Root `frontend`, Build `npm run build`, Output `dist`, set `VITE_LANGGRAPH_API_URL` to your Render URL.
