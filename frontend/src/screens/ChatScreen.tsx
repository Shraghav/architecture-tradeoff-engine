import { GripVerticalIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ChatPanel } from "@/components/ChatPanel";
import { SubagentPanels } from "@/components/SubagentPanels";
import { WeightApprovalCard } from "@/components/WeightApprovalCard";
import type { ChatScreenProps } from "@/interfaces/ComponentProps";

/**
 * Primary Chat Window screen with resizable split panels for Chat/Approval and Parallel Subagents.
 */
export function ChatScreen({
  stream,
  onThreadCreated,
  onNewChat,
  onSelectScreen,
  onError,
}: ChatScreenProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [chatWidthPercent, setChatWidthPercent] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem("decision-engine-split"));
      return saved >= 25 && saved <= 75 ? saved : 44;
    } catch {
      return 44;
    }
  });

  useEffect(() => {
    if (!dragging) return;

    /**
     * Resize left/right split-pane percentages while dragging the divider.
     */
    const onPointerMove = (e: PointerEvent) => {
      try {
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect || rect.width <= 0) return;
        const pct = Math.max(25, Math.min(75, Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10));
        setChatWidthPercent(pct);
        localStorage.setItem("decision-engine-split", String(pct));
      } catch {
        // Ignore resize error
      }
    };

    /**
     * Stop split-pane dragging on pointer release.
     */
    const onPointerUp = () => {
      try {
        setDragging(false);
      } catch {
        setDragging(false);
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [dragging]);

  /**
   * Begin dragging the vertical split-pane divider.
   */
  function handleStartResize(e: React.PointerEvent<HTMLDivElement>) {
    try {
      e.preventDefault();
      setDragging(true);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to resize panels.");
    }
  }

  return (
    <div
      ref={containerRef}
      className={`flex w-full flex-col gap-4 lg:flex-row lg:gap-0 ${dragging ? "select-none" : ""}`}
    >
      <div className="min-w-0 space-y-4 lg:shrink-0" style={{ flexBasis: `${chatWidthPercent}%` }}>
        <WeightApprovalCard stream={stream} onError={onError} />
        <ChatPanel
          stream={stream}
          onThreadCreated={onThreadCreated}
          onNewChat={onNewChat}
          onSelectScreen={onSelectScreen}
          onError={onError}
        />
      </div>

      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize Chat and Subagent panels"
        onPointerDown={handleStartResize}
        className="hidden cursor-col-resize items-center justify-center px-1.5 lg:flex"
        title="Drag to resize Chat and Subagent panels"
      >
        <div className="flex h-14 w-2 items-center justify-center rounded-full bg-border transition hover:bg-primary">
          <GripVerticalIcon className="size-3 text-muted-foreground" />
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <SubagentPanels stream={stream} />
      </div>
    </div>
  );
}
