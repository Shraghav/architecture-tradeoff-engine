"""Custom tools for the Technical Trade-off & Decision Engine."""

import logging
import os
from dotenv import load_dotenv
from langchain.tools import ToolRuntime, tool
from telethon import TelegramClient
from telethon.sessions import StringSession
from schemas import CriterionScore

logger = logging.getLogger(__name__)
load_dotenv()
api_id = os.getenv("TELEGRAM_API_ID")
api_hash = os.getenv("TELEGRAM_API_HASH")
telegram_client = os.getenv("TELEGRAM_CLIENT")

@tool
def calculate_weighted_score(criteria: list[CriterionScore]) -> dict[str, float | str]:
    """Validate weights sum to 100 and compute deterministic weighted scores out of 10.

    Args:
        criteria: List of CriterionScore items, each with a weight and per-option scores (1-10).

    Returns:
        Mapping of each option name to its weighted total score out of 10 (rounded to 2 decimals),
        or an error dict telling the model how to self-correct if weights do not sum to 100.

    Raises:
        ValueError: If criteria is empty or an option is missing a score.
    """
    try:
        total_weight = sum(c.weight for c in criteria)
        if total_weight != 100:
            breakdown = [(c.criterion, c.weight) for c in criteria]
            return {
                "error": (
                    f"Weights must sum to 100, got {total_weight} from {breakdown}. "
                    "Call read_file on /context/decision_brief.md and retry calculate_weighted_score "
                    "with ONLY the exact approved criteria and weights."
                )
            }

        option_names = [s.option for s in criteria[0].scores]
        if not option_names:
            raise ValueError("Each criterion must include at least one option score.")

        totals: dict[str, float] = {name: 0.0 for name in option_names}
        for item in criteria:
            score_map = {s.option.strip().lower(): s.score for s in item.scores}
            missing = [name for name in option_names if name.strip().lower() not in score_map]
            if missing:
                return {
                    "error": (
                        f"Criterion '{item.criterion}' is missing scores for {missing}. "
                        f"Every criterion must use the exact same option names: {option_names}. "
                        "Retry calculate_weighted_score with all options scored."
                    )
                }
            for name in option_names:
                totals[name] += score_map[name.strip().lower()] * (item.weight / 100.0)

        return {name: round(val, 2) for name, val in totals.items()}
    except Exception as exc:
        logger.error("Error in calculate_weighted_score: %s", exc)
        raise ValueError(f"Failed to calculate weighted scores: {exc}") from exc

@tool
def update_user_preferences(key: str, value: str, runtime: ToolRuntime) -> str:
    """Update a durable engineering constraint in the LangGraph Store.

    Only use this for persistent team/organization facts, never for temporary hypotheticals.

    Args:
        key: EngineeringProfile field name (e.g., team_size, cloud_provider, ops_tolerance).
        value: Persistent constraint value to save.
        runtime: LangGraph tool runtime providing access to the long-term store.

    Returns:
        Confirmation message describing the saved preference.

    Raises:
        RuntimeError: If the long-term store is unavailable or write fails.
    """
    try:
        if runtime.store is None:
            raise RuntimeError("Long-term store is not configured.")

        runtime.store.put(("engineering_profile"), key, {"value": value})
        return f"Saved durable engineering preference: {key} = '{value}'."
    except Exception as exc:
        logger.error("Error in update_user_preferences: %s", exc)
        return f"Safe error: Could not update preference '{key}': {exc}"


@tool
async def send_telegram_message(message: str) -> str:
    """Send ONLY the final weighted decision summary to Telegram after evaluation completes.

    NEVER use this tool for greetings, follow-up questions, or general chit-chat.

    Args:
        message: The final weighted decision summary containing winner, scores, and trade-offs.

    Returns:
        Confirmation message describing the sent message or a safe refusal/error message.

    Raises:
        RuntimeError: If the telegram API is unavailable or send fails.
    """
    try:
        session_str = os.getenv("TELEGRAM_SESSION_STRING")
        if not session_str:
            return "Telegram skipped: generate TELEGRAM_SESSION_STRING using backend/telegram_session_check.ipynb."

        async with TelegramClient(StringSession(session_str), api_id, api_hash) as client:
            await client.send_message(telegram_client, message)
        return "Message sent successfully to the channel"
    except Exception as exc:
        logger.error("Error in send_telegram_message: %s", exc)
        return f"Could not send telegram message: {exc}"