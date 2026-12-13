import logging
from langchain.agents.middleware import AgentState, after_model
from langgraph.runtime import Runtime

logger = logging.getLogger(__name__)


def is_decision_brief_write(request) -> bool:
    """Trigger HITL only when write_file targets decision_brief.md.

    Args:
        request: LangChain ToolCallRequest containing the pending tool_call.

    Returns:
        True if file_path ends with 'decision_brief.md', False otherwise.

    Raises:
        RuntimeError: If reading the tool call arguments fails.
    """
    try:
        file_path = request.tool_call["args"].get("file_path")
        return file_path.endswith("decision_brief.md")
    except Exception as exc:
        logger.error("Error in is_decision_brief_write: %s", exc)
        raise RuntimeError(f"Failed to check decision brief path: {exc}") from exc

HITL_INTERRUPT_ON = {
    "write_file": {
        "allowed_decisions": ["approve", "edit", "reject"],
        "when": is_decision_brief_write,
    }
}

@after_model
def verify_tradeoffs_gate(state: AgentState, runtime: Runtime) -> None:
    """Verify the final DecisionMatrix includes concrete trade-offs for every option.

    Args:
        state: Current LangGraph agent state containing structured_response.
        runtime: LangGraph runtime context.

    Returns:
        None.

    Raises:
        ValueError: If any evaluated option is missing concrete trade-offs.
    """
    try:
        structured = state.get("structured_response")
        if structured is None or not structured.criteria_scores:
            return None

        tradeoffs_by_option = {s.option: s.tradeoffs for s in structured.option_summaries}
        for option in structured.options:
            if not tradeoffs_by_option.get(option):
                raise ValueError(f"Quality gate failed: missing trade-offs for '{option}'.")

        return None
    except ValueError:
        raise
    except Exception as exc:
        logger.error("Error in verify_tradeoffs_gate: %s", exc)
        raise RuntimeError(f"Quality gate check failed: {exc}") from exc
