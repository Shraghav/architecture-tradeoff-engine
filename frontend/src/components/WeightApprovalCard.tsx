import { CheckCircle2Icon, PlusIcon, ScaleIcon, Trash2Icon, XCircleIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ActionRequest, WeightItem } from "@/interfaces/WeightApproval";
import type { WeightApprovalCardProps } from "@/interfaces/ComponentProps";
import { applyCriteriaToContent, parseWeightsFromContent } from "@/services/approvalService";

/**
 * HITL approval card allowing criterion name edits, weight adjustments (100% total), or rejection.
 */
export function WeightApprovalCard({ stream, onError }: WeightApprovalCardProps) {
  const action =
    (stream.interrupt?.value as { action_requests?: ActionRequest[] } | undefined)?.action_requests?.[0] ?? null;
  const originalContent = typeof action?.args?.content === "string" ? action.args.content : "";

  const [items, setItems] = useState<WeightItem[]>([]);
  const [draftContent, setDraftContent] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    try {
      setDraftContent(originalContent);
      setItems(parseWeightsFromContent(originalContent));
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to parse interrupt payload.");
    }
  }, [originalContent, onError]);

  if (!stream.interrupt || !action) return null;

  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
  const hasWeights = items.length > 0;
  const isValidTotal = !hasWeights || (totalWeight === 100 && items.every((item) => item.label.trim().length > 0));

  /**
   * Apply a criteria list transformation and sync the serialized decision brief draft.
   */
  function updateCriteria(transform: (prev: WeightItem[]) => WeightItem[]) {
    try {
      setItems((prev) => {
        const next = transform(prev);
        setDraftContent(applyCriteriaToContent(originalContent, next));
        return next;
      });
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to update evaluation criteria.");
    }
  }

  /**
   * Approve, submit edits, or reject proposed criteria to resume or stop the graph.
   */
  async function handleDecision(approved: boolean) {
    try {
      if (!action || (approved && !isValidTotal)) return;
      setSubmitting(true);
      const decision = !approved
        ? {
          type: "reject",
          message:
            "STOP_EXECUTION: User rejected the proposed criteria and weights. Stop immediately without running subagents, write_file, or send_telegram_message.",
        }
        : draftContent !== originalContent
          ? { type: "edit", edited_action: { name: action.name, args: { ...action.args, content: draftContent } } }
          : { type: "approve" };

      await stream.respond({ decisions: [decision] });
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to submit approval decision.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-xl border-2 border-amber-500/70 bg-amber-50/90 p-4 shadow-md dark:bg-amber-950/30">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ScaleIcon className="size-4 text-amber-600 dark:text-amber-400" />
          <h3 className="text-sm font-semibold text-foreground">Criteria &amp; Weights Approval</h3>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="xs"
            variant="outline"
            className="cursor-pointer"
            onClick={() =>
              updateCriteria((prev) => [
                ...prev,
                { id: Math.max(1000, ...prev.map((i) => i.id + 1)), label: "New Criterion", weight: 0, originalLabel: "" },
              ])
            }
          >
            <PlusIcon className="mr-1 size-3" />
            Add Criterion
          </Button>
          {hasWeights && <Badge variant={isValidTotal ? "secondary" : "destructive"}>Total: {totalWeight}%</Badge>}
        </div>
      </div>

      {hasWeights ? (
        <div className="mb-3 grid gap-2">
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-2 text-xs">
              <input
                type="text"
                value={item.label}
                onChange={(e) =>
                  updateCriteria((prev) => prev.map((r) => (r.id === item.id ? { ...r, label: e.target.value } : r)))
                }
                placeholder="Criterion name"
                className="min-w-0 flex-1 rounded border border-input bg-background px-2 py-1 font-medium text-foreground"
              />
              <div className="flex shrink-0 items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={item.weight}
                  onChange={(e) => {
                    const val =
                      e.target.value === "" ? 0 : Math.max(0, Math.min(100, Number.parseInt(e.target.value, 10) || 0));
                    updateCriteria((prev) => prev.map((r) => (r.id === item.id ? { ...r, weight: val } : r)));
                  }}
                  className="w-16 rounded border border-input bg-background px-2 py-1 text-right text-xs text-foreground"
                />
                <span className="text-muted-foreground">%</span>
              </div>
              {items.length > 1 && (
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  className="cursor-pointer text-muted-foreground hover:text-destructive"
                  onClick={() => updateCriteria((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== item.id) : prev))}
                  aria-label="Remove criterion"
                >
                  <Trash2Icon className="size-3.5" />
                </Button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <pre className="mb-3 max-h-40 overflow-auto rounded-lg border border-border bg-card p-2 text-xs whitespace-pre-wrap text-foreground">
          {draftContent}
        </pre>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button size="sm" variant="outline" className="cursor-pointer" disabled={submitting} onClick={() => void handleDecision(false)}>
          <XCircleIcon className="mr-1.5 size-3.5" />
          Reject &amp; Stop
        </Button>
        <Button
          size="sm"
          className="cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
          disabled={submitting || !isValidTotal}
          onClick={() => void handleDecision(true)}
        >
          <CheckCircle2Icon className="mr-1.5 size-3.5" />
          {submitting ? "Resuming..." : "Approve & Run Analysis"}
        </Button>
      </div>
    </div>
  );
}
