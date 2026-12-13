import { useMessages } from "@langchain/react";
import { ShieldAlertIcon, ThumbsUpIcon, UsersIcon } from "lucide-react";
import { MessageResponse } from "@/components/ai-elements/message";
import { Badge } from "@/components/ui/badge";
import type { SubagentCardProps, SubagentPanelsProps } from "@/interfaces/ComponentProps";
import { extractSubagentText } from "@/services/messageService";

/**
 * Render a single live-streaming subagent card (Advocate or Skeptic).
 */
function SubagentCard({ stream, subagent }: SubagentCardProps) {
  const messages = useMessages(stream, subagent);
  const body = extractSubagentText(messages) || (typeof subagent.output === "string" ? subagent.output : "");

  const isAdvocate = subagent.name.toLowerCase().includes("advocate");
  const completeBadge = isAdvocate
    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
    : "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30";
  const statusClasses =
    subagent.status === "error"
      ? "bg-destructive/15 text-destructive border-destructive/30"
      : subagent.status === "complete"
        ? completeBadge
        : "bg-primary/15 text-primary border-primary/30";

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-background/80 shadow-xs">
      <div
        className={`flex items-center justify-between border-b px-4 py-2.5 ${
          isAdvocate ? "border-emerald-500/30 bg-emerald-500/10" : "border-violet-500/30 bg-violet-500/10"
        }`}
      >
        <div className="flex items-center gap-2 text-xs font-semibold capitalize text-foreground">
          {isAdvocate ? (
            <ThumbsUpIcon className="size-4 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <ShieldAlertIcon className="size-4 text-violet-600 dark:text-violet-400" />
          )}
          <span>{subagent.name}</span>
        </div>
        <Badge variant="outline" className={`text-[11px] capitalize ${statusClasses}`}>
          {subagent.status}
        </Badge>
      </div>
      <div className="flex-1 overflow-y-auto p-4 text-xs leading-relaxed text-foreground">
        {body ? (
          <MessageResponse>{body}</MessageResponse>
        ) : (
          <div className="flex items-center gap-2 text-muted-foreground">
            <span className="size-2 animate-pulse rounded-full bg-primary" />
            <span>The agent is thinking...</span>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Parallel live-streaming container for Advocate and Skeptic subagents.
 */
export function SubagentPanels({ stream }: SubagentPanelsProps) {
  const subagents = [...stream.subagents.values()];

  return (
    <section className="flex h-[calc(100vh-7.5rem)] min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground">
          <UsersIcon className="size-4 shrink-0 text-primary" />
          <span className="truncate">Parallel Subagent Execution (Advocate &amp; Skeptic)</span>
        </div>
        <Badge variant="secondary" className="shrink-0 text-xs">
          {subagents.length} {subagents.length === 1 ? "worker" : "workers"}
        </Badge>
      </div>

      {subagents.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 p-8 text-center text-sm text-muted-foreground">
          Advocate and Skeptic will stream side-by-side here in full detail once you approve the criteria weights.
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-[repeat(auto-fit,minmax(270px,1fr))] gap-4 overflow-y-auto">
          {subagents.map((subagent) => (
            <SubagentCard key={subagent.id} stream={stream} subagent={subagent} />
          ))}
        </div>
      )}
    </section>
  );
}
