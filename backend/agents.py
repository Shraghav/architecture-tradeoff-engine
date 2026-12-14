"""Agent definitions: advocate/skeptic subagents and create_deep_agent orchestrator."""

import logging
from pathlib import Path
from dotenv import load_dotenv
from deepagents import create_deep_agent
from deepagents.backends import CompositeBackend, FilesystemBackend, StateBackend
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_mistralai import ChatMistralAI
import os
from middleware import (
    HITL_INTERRUPT_ON,
    verify_tradeoffs_gate,
)
from langchain.agents.middleware import ModelFallbackMiddleware, SummarizationMiddleware
from prompts import ADVOCATE_PROMPT, ORCHESTRATOR_PROMPT, SKEPTIC_PROMPT
from schemas import DecisionMatrix
from tools import calculate_weighted_score, update_user_preferences, send_telegram_message

logger = logging.getLogger(__name__)

load_dotenv(override=True)
from langfuse.langchain import CallbackHandler

WORKSPACE_DIR = Path(__file__).resolve().parent.parent / "workspace"
WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)


def build_decision_engine_graph():
    """Build and compile the Deep Agent orchestrator with isolated subagents and middleware.

    Args:
        None.

    Returns:
        Compiled LangGraph runnable for the Technical Trade-off & Decision Engine.

    Raises:
        RuntimeError: If LLM, subagents, or Deep Agent compilation fails.
    """
    try:
        llm = os.getenv("LLM_MODEL")
        fallback_middleware = ModelFallbackMiddleware(
            os.getenv("FALLBACK_LLM_MODEL_1"),
            os.getenv("FALLBACK_LLM_MODEL_2"),
        )

        subagents = [
            {
                "name": "advocate",
                "description": "Builds the strongest technical case for every candidate option in /context/decision_brief.md.",
                "system_prompt": ADVOCATE_PROMPT,
                "model": llm,
                "middleware": [fallback_middleware],
                "interrupt_on": {"write_file": False},
            },
            {
                "name": "skeptic",
                "description": "Identifies failure modes, hidden operational costs, and edge cases for every option in /context/decision_brief.md.",
                "system_prompt": SKEPTIC_PROMPT,
                "model": llm,
                "middleware": [fallback_middleware],
                "interrupt_on": {"write_file": False},
            },
        ]

        backend = CompositeBackend(
            default=StateBackend(),
            routes={
                "/profile/": FilesystemBackend(
                    root_dir=WORKSPACE_DIR, virtual_mode=True
                ),
            },
        )

        langfuse_handler = CallbackHandler()

        compiled_graph = create_deep_agent(
            model=llm,
            backend=backend,
            tools=[calculate_weighted_score, update_user_preferences, send_telegram_message],
            system_prompt=ORCHESTRATOR_PROMPT,
            subagents=subagents,
            middleware=[
                verify_tradeoffs_gate,
                SummarizationMiddleware(model=llm),
                fallback_middleware,
            ],
            interrupt_on=HITL_INTERRUPT_ON,
            response_format=DecisionMatrix,
        )

        return compiled_graph.with_config(
            {"callbacks": [langfuse_handler], "run_name": "decision-engine-orchestrator"}
        )
    except Exception as exc:
        logger.error("Error in build_decision_engine_graph: %s", exc)
        raise RuntimeError(f"Failed to build Decision Engine graph: {exc}") from exc


graph = build_decision_engine_graph()
