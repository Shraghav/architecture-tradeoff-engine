import { AIMessage, type BaseMessage } from "@langchain/core/messages";
import type { AnyStream } from "@langchain/react";
import type { AgentActivityStatus, ParsedMessageContent } from "@/interfaces/AgentStatus";
import type { DecisionMatrix } from "@/interfaces/DecisionMatrix";

/**
 * Determine the current agent activity label and status tone from the LangGraph stream.
 */
export function getAgentStatus(stream: AnyStream): AgentActivityStatus {
  try {
    if (stream.error) return { label: "Error: Evaluation failed", tone: "error" };
    if (stream.interrupt) return { label: "Paused: Waiting for criteria & weights approval", tone: "paused" };

    const isStopped = stream.messages.some((msg) => {
      const text = typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content ?? "");
      return text.includes("STOP_EXECUTION") || text.includes("User rejected the proposed criteria");
    });

    if (!stream.isLoading) {
      if (isStopped) return { label: "Stopped: Evaluation cancelled by user", tone: "stopped" };
      const matrix = (stream.values as Record<string, unknown> | undefined)?.structured_response as
        | DecisionMatrix
        | undefined;
      if (matrix?.options?.length && matrix?.criteria_scores?.length) {
        return { label: "Completed: Session closed — results ready", tone: "done" };
      }
      return { label: "Ready: Ask a technical trade-off question", tone: "idle" };
    }

    const activeWorkers = [...stream.subagents.values()].filter((s) => s.status === "running").map((s) => s.name);
    if (activeWorkers.length > 0) {
      return { label: `Running subagents in parallel: ${activeWorkers.join(" & ")}...`, tone: "running" };
    }
    const lastTool = stream.toolCalls.at(-1);
    if (lastTool?.status === "running") {
      return { label: `Running tool: ${lastTool.name}...`, tone: "running" };
    }
    return { label: "Orchestrator is analyzing context and synthesizing...", tone: "running" };
  } catch {
    return { label: "Working...", tone: "running" };
  }
}

/**
 * Extract plain text, reasoning blocks, and any embedded DecisionMatrix JSON from a message.
 */
export function parseMessage(message: BaseMessage): ParsedMessageContent {
  try {
    let text = "";
    let reasoning = "";

    if (typeof message.content === "string") {
      text = message.content;
    } else if (Array.isArray(message.content)) {
      const textParts: string[] = [];
      const reasoningParts: string[] = [];
      for (const block of message.content) {
        if (typeof block === "string") {
          textParts.push(block);
        } else if (block && typeof block === "object") {
          const rec = block as Record<string, unknown>;
          if (rec.type === "text" && typeof rec.text === "string") {
            textParts.push(rec.text);
          } else if (rec.type === "thinking" || rec.type === "reasoning") {
            reasoningParts.push(String(rec.thinking ?? rec.reasoning ?? ""));
          }
        }
      }
      text = textParts.join("\n");
      reasoning = reasoningParts.filter(Boolean).join("\n");
    }

    let matrix: DecisionMatrix | null = null;
    const trimmed = text.trim();
    if (trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed) as Partial<DecisionMatrix>;
        if (
          Array.isArray(parsed.options) &&
          Array.isArray(parsed.criteria_scores) &&
          typeof parsed.recommendation === "string"
        ) {
          matrix = parsed as DecisionMatrix;
        }
      } catch {
        matrix = null;
      }
    }

    return { text, reasoning, matrix };
  } catch {
    return { text: "", reasoning: "", matrix: null };
  }
}

/**
 * Extract readable AI text from a subagent's streamed message list.
 */
export function extractSubagentText(messages: BaseMessage[]): string {
  try {
    return messages
      .filter((m) => m.getType() === "ai")
      .map((m) => parseMessage(m).text)
      .filter(Boolean)
      .join("\n\n");
  } catch {
    return "";
  }
}

/**
 * Collect generated markdown report contents from tool calls and AI messages.
 */
export function collectReportFiles(
  toolCalls: Array<{ name: string; args?: unknown }>,
  messages: BaseMessage[] = [],
  subagentName?: string,
  subagentOutput?: unknown
): Record<string, string> {
  try {
    const files: Record<string, string> = {};
    const assign = (args: unknown) => {
      if (!args || typeof args !== "object") return;
      const { file_path, content } = args as { file_path?: unknown; content?: unknown };
      if (typeof file_path !== "string" || typeof content !== "string" || !content.trim()) return;
      if (file_path.endsWith("orchestrator.md")) files.orchestrator = content;
      else if (file_path.endsWith("decision_brief.md")) files.brief = content;
      else if (file_path.endsWith("advocate.md")) files.advocate = content;
      else if (file_path.endsWith("skeptic.md")) files.skeptic = content;
    };

    for (const tc of toolCalls) {
      if (tc.name === "write_file" || tc.name === "edit_file") assign(tc.args);
    }
    for (const msg of messages) {
      if (AIMessage.isInstance(msg) && Array.isArray(msg.tool_calls)) {
        for (const tc of msg.tool_calls) {
          if (tc.name === "write_file" || tc.name === "edit_file") assign(tc.args);
        }
      }
    }

    if (subagentName && typeof subagentOutput === "string" && subagentOutput.trim()) {
      const lower = subagentName.toLowerCase();
      if (lower.includes("advocate") && !files.advocate) files.advocate = subagentOutput;
      if (lower.includes("skeptic") && !files.skeptic) files.skeptic = subagentOutput;
    }
    return files;
  } catch {
    return {};
  }
}
