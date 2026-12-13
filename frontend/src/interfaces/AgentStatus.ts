import type { DecisionMatrix } from "@/interfaces/DecisionMatrix";

export type NavScreen = "chat" | "matrix" | "reports" | "history";

export type AgentTone = "idle" | "running" | "paused" | "stopped" | "done" | "error";

export interface AgentActivityStatus {
  label: string;
  tone: AgentTone;
}

export interface ParsedMessageContent {
  text: string;
  reasoning: string;
  matrix: DecisionMatrix | null;
}
