import { ArrowLeftIcon, ClockIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EmptyStateGateProps } from "@/interfaces/ComponentProps";

/**
 * Shared placeholder card shown when Decision Matrix or Agent Reports are viewed before completion.
 */
export function EmptyStateGate({
  title,
  hasMessages,
  statusLabel,
  onNavigateChat,
}: EmptyStateGateProps) {
  return (
    <section className="mx-auto mt-8 max-w-2xl rounded-xl border border-border bg-card p-8 text-center shadow-sm">
      <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
        <ClockIcon className="size-5" />
      </div>
      <h2 className="mb-2 text-base font-semibold text-foreground">{title} Not Ready Yet</h2>
      <p className="mb-5 text-sm text-muted-foreground">
        {hasMessages
          ? `${title} will unlock after completion (${statusLabel}).`
          : "No evaluation has been started yet. Ask a trade-off question in the Chat Window first."}
      </p>
      <Button
        type="button"
        className="cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
        onClick={onNavigateChat}
      >
        <ArrowLeftIcon className="mr-1.5 size-4" />
        Go to Chat Window
      </Button>
    </section>
  );
}
