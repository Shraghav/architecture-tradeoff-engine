import { HistoryIcon, PlusIcon, RefreshCwIcon, Trash2Icon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { HistoryScreenProps } from "@/interfaces/ComponentProps";
import { getThreadTitle } from "@/services/threadService";

/**
 * Full-width Saved Conversations history screen for restoring or deleting past evaluation threads.
 */
export function HistoryScreen({
  threads,
  activeThreadId,
  onRefresh,
  onSelectThread,
  onDeleteThread,
  onNewChat,
}: HistoryScreenProps) {
  return (
    <section className="mx-auto flex h-[calc(100vh-7.5rem)] max-w-4xl flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-5 py-3.5">
        <div className="flex items-center gap-2 text-base font-semibold text-foreground">
          <HistoryIcon className="size-5 text-primary" />
          <span>Saved Conversations</span>
          <Badge variant="secondary">{threads.length}</Badge>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="outline" className="cursor-pointer" onClick={() => void onRefresh()}>
            <RefreshCwIcon className="mr-1.5 size-3.5" />
            Refresh
          </Button>
          <Button
            type="button"
            size="sm"
            className="cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            onClick={onNewChat}
          >
            <PlusIcon className="mr-1.5 size-3.5" />
            New Chat
          </Button>
        </div>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {threads.length === 0 ? (
          <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 p-8 text-center text-sm text-muted-foreground">
            No saved conversations yet. Start a trade-off comparison in Chat Window.
          </div>
        ) : (
          threads.map((t) => {
            const isSelected = t.thread_id === activeThreadId;
            return (
              <div
                key={t.thread_id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectThread(t.thread_id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") onSelectThread(t.thread_id);
                }}
                className={`group flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition ${
                  isSelected
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border bg-background/60 text-foreground hover:border-primary/50 hover:bg-muted/40"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{getThreadTitle(t)}</p>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    {new Date(t.updated_at).toLocaleString()} · {t.thread_id.slice(0, 8)}
                  </p>
                </div>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  className="cursor-pointer text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                  onClick={(e) => void onDeleteThread(e, t.thread_id)}
                  aria-label="Delete session"
                  title="Delete session"
                >
                  <Trash2Icon className="size-4" />
                </Button>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
