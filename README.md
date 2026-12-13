# Technical Trade-off & Decision Engine

A multi-agent architecture evaluation system built with **LangChain**, **DeepAgents** (`create_deep_agent`), and **LangGraph**. Given any comparison query across 2 or more technologies, it adapts evaluation criteria to your company's engineering stack, pauses for Human-in-the-Loop (HITL) weight approval, runs isolated **Advocate** and **Skeptic** agents in parallel, calculates deterministic weighted scores, outputs a structured decision matrix, and sends the final summary via Telegram.

---

## Project Scope

- **N-Option Evaluation**: Compares 2, 3, or more frameworks, cloud services, databases, or architectures in one workflow.
- **Company Profile Grounding**: Extracts team size, cloud provider, ops tolerance, primary stack, budget sensitivity, and compliance requirements from your company profile and overrides defaults when the prompt specifies new constraints.
- **Chit-Chat Guardrail**: Blocks casual or non-technical messages before invoking tools or subagents.
- **Human-in-the-Loop (HITL) Control**: Pauses right after drafting evaluation criteria and weights so you can approve, edit names/weights (summing to 100%), or reject and stop the run.
- **Parallel Isolated Subagents**: Evaluates technical strengths (`advocate`) and failure modes/hidden costs (`skeptic`) concurrently without sharing outputs between workers.
- **Deterministic Math & Quality Gate**: Computes final weighted scores out of 10 via code rather than LLM math and validates that every option has concrete trade-offs before completion.
- **Reports, Alerts & Tracing**: Produces structured decision matrices and Markdown reports, sends only the final weighted summary to Telegram, and traces runs in Langfuse.

---

## Tech Stack

### Backend
- **Orchestration & Agents**: Python `>=3.11`, `langchain`, `deepagents` (`create_deep_agent`), `langgraph`, `langgraph-cli`
- **Models & Fallbacks**: `langchain-google-genai` (`gemini-3.1-flash-lite`), `langchain-mistralai`, OpenRouter fallback via `ModelFallbackMiddleware`
- **Validation & Persistence**: `pydantic` v2, LangGraph `CompositeBackend` (`StateBackend` + `FilesystemBackend`)
- **Integrations & Observability**: `langfuse` (LLM & tool tracing), `telethon` (Telegram alerts), `python-dotenv`, `uv`

### Frontend
- **UI & Streaming**: React 19, TypeScript, Vite, Tailwind CSS v4, `@langchain/react` (`useStream`), AI Elements, shadcn/ui
- **Screens**: Chat Window, Decision Matrix, Agent Reports, and History

---

### Key Architectural Layers
1. **Orchestrator Agent**: Drives the end-to-end pipeline—context merging, criteria drafting, parallel subagent delegation, tool execution, and final structured `DecisionMatrix` output.
2. **Storage & Context Routing (`CompositeBackend`)**:
   - **Per-Thread State (`StateBackend`)**: Isolates generated decision briefs and agent reports per conversation thread so sessions never overwrite each other.
   - **Workspace Mount (`FilesystemBackend`)**: Exposes the company engineering profile (`company_profile.txt`) at runtime for context-aware recommendations.
3. **Middleware Pipeline**:
   - **Selective HITL Interrupt**: Pauses only when writing the initial decision brief, never on final agent reports.
   - **Quality Gate (`after_model`)**: Verifies every evaluated option includes concrete trade-offs before finishing.
   - **Resilience & Context Management**: Combines automatic conversation summarization with model fallback handling.
4. **Telemetry & External Dispatch**: Captures execution traces in Langfuse and guards Telegram notifications so only finalized weighted summaries are sent.

---

## Running Locally

1. **Configure Environment**: Copy `.env.example` to `.env` in `decision-engine/` and set your LLM, Langfuse, and Telegram keys.
2. **Start Backend** (port `2024`):
   ```powershell
   cd decision-engine\backend
   ..\.venv\Scripts\langgraph.exe dev --port 2024
   ```
3. **Start Frontend**:
   ```powershell
   cd decision-engine\frontend
   npm install
   npm run dev
   ```
