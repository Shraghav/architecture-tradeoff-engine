import type { ToolPart } from "@/components/ai-elements/tool";
import type { ReportTab } from "@/interfaces/ReportTab";

export const PRE_PROMPTS: string[] = [
  "Compare CrewAI, LangChain, and n8n for internal developer-assist agents with minimal cost.",
  "Compare Cloud Run, GKE Autopilot, and Compute Engine for our FastAPI + Next.js platform.",
  "Compare Cloud SQL (PostgreSQL), Firestore, and CockroachDB for multi-tenant SaaS data.",
  "Compare Gemini, Claude Sonnet, and DeepSeek for real-time developer code-assist workflows.",
];

export const TONE_CLASSES: Record<string, string> = {
  error: "bg-destructive/15 text-destructive border-destructive/30",
  paused: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  stopped: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  done: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  running: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
  idle: "bg-muted text-muted-foreground border-border",
};

export const TOOL_STATE_MAP: Record<string, ToolPart["state"]> = {
  finished: "output-available",
  error: "output-error",
};

export const REPORT_TABS: ReportTab[] = [
  { key: "orchestrator", label: "Orchestrator Report", filename: "orchestrator.md" },
  { key: "brief", label: "Decision Brief", filename: "decision_brief.md" },
  { key: "advocate", label: "Advocate Analysis", filename: "advocate.md" },
  { key: "skeptic", label: "Skeptic Analysis", filename: "skeptic.md" },
];
