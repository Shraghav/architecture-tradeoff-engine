import { AIMessage, HumanMessage } from "@langchain/core/messages";
import {
  ActivityIcon,
  BotIcon,
  CheckIcon,
  FileTextIcon,
  LockIcon,
  PlusIcon,
  SendIcon,
  SparklesIcon,
  TableIcon,
  UploadIcon,
  XIcon,
  PencilSparklesIcon
} from "lucide-react";
import { useRef, useState } from "react";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  type PromptInputMessage,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Reasoning, ReasoningContent, ReasoningTrigger } from "@/components/ai-elements/reasoning";
import { Tool, ToolContent, ToolHeader, ToolInput, ToolOutput } from "@/components/ai-elements/tool";
import { PRE_PROMPTS, TONE_CLASSES, TOOL_STATE_MAP } from "@/components/constants";
import { Button } from "@/components/ui/button";
import type { ChatPanelProps } from "@/interfaces/ComponentProps";
import { getAgentStatus, parseMessage } from "@/services/messageService";

/**
 * Main AI Elements conversation panel with Pre-Prompts toggle, send confirmation, and session lock.
 */
export function ChatPanel({
  stream,
  onThreadCreated,
  onNewChat,
  onSelectScreen,
  onError,
}: ChatPanelProps) {
  const [input, setInput] = useState("");
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [showPrePrompts, setShowPrePrompts] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileText, setProfileText] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activity = getAgentStatus(stream);
  const isClosed = activity.tone === "done" || activity.tone === "error";
  const isStopped = activity.tone === "stopped";

  /**
   * Read an uploaded .txt company profile file into state.
   */
  async function handleProfileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    try {
      const file = e.target.files?.[0];
      if (!file) return;
      setProfileName(file.name);
      setProfileText((await file.text()).trim());
      e.target.value = "";
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to read profile text file.");
    }
  }

  /**
   * Handle prompt queueing, 2nd-step confirmation, cancellation, or stopping the active run.
   */
  async function handleComposerAction(
    action: "queue" | "confirm" | "cancel" | "stop",
    rawText?: string
  ) {
    try {
      if (action === "stop") {
        await stream.stop();
        return;
      }
      if (action === "cancel") {
        if (pendingPrompt) setInput(pendingPrompt);
        setPendingPrompt(null);
        return;
      }
      if (stream.isLoading || isClosed) return;

      if (action === "queue") {
        const trimmed = (rawText ?? "").trim();
        if (!trimmed) return;
        setPendingPrompt(trimmed);
        setInput("");
        setShowPrePrompts(false);
        return;
      }

      if (!pendingPrompt) return;
      const textToSend = pendingPrompt;
      setPendingPrompt(null);

      let targetThreadId = stream.threadId;
      if (!targetThreadId) {
        const created = await stream.client.threads.create({ metadata: { app: "decision_engine_ui" } });
        targetThreadId = created.thread_id;
        onThreadCreated(targetThreadId);
      }

      const content = profileText
        ? `Company Profile (${profileName}):\n${profileText}\n\nQuestion:\n${textToSend}`
        : textToSend;

      await stream.submit(
        { messages: [{ role: "user", content }] },
        { threadId: targetThreadId, metadata: { app: "decision_engine_ui" } }
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to process message action.");
    }
  }

  return (
    <section className="flex h-[calc(100vh-7.5rem)] min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-2.5 text-xs">
        <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-medium ${TONE_CLASSES[activity.tone]}`}>
          <ActivityIcon className={`size-3.5 shrink-0 ${stream.isLoading ? "animate-pulse" : ""}`} />
          <span className="truncate">{activity.label}</span>
        </div>
        <div className="flex items-center gap-2">
          {!isClosed && (
            <Button
              type="button"
              size="xs"
              variant={showPrePrompts ? "secondary" : "outline"}
              className="cursor-pointer"
              onClick={() => setShowPrePrompts((prev) => !prev)}
            >
              <SparklesIcon className="mr-1 size-3 text-primary" />
              Pre-Prompts
            </Button>
          )}
          {stream.threadId && (
            <span className="font-mono text-[11px] text-muted-foreground">Session: {stream.threadId.slice(0, 8)}</span>
          )}
        </div>
      </div>

      {showPrePrompts && !isClosed && (
        <div className="grid gap-1.5 border-b border-border bg-muted/20 p-3">
          <span className="px-1 text-[11px] font-semibold text-muted-foreground">
            Quick Pre-Prompts (click to preview &amp; confirm)
          </span>
          {PRE_PROMPTS.map((promptText, idx) => (
            <button
              key={idx}
              type="button"
              disabled={stream.isLoading}
              onClick={() => void handleComposerAction("queue", promptText)}
              className="cursor-pointer rounded-md border border-border bg-card px-2.5 py-1.5 text-left text-xs text-foreground transition hover:border-primary hover:bg-primary/10 disabled:opacity-50"
            >
              {promptText}
            </button>
          ))}
        </div>
      )}

      <Conversation className="flex-1">
        <ConversationContent>
          {stream.messages.length === 0 ? (
            <ConversationEmptyState
              icon={<PencilSparklesIcon className="size-9 text-primary" />}
              title="Technical Trade-off & Decision Engine"
              description="Type a trade-off question below or click Pre-Prompts at the top to launch a sample comparison."
            />
          ) : (
            stream.messages.map((msg, index) => {
              if (HumanMessage.isInstance(msg)) {
                const { text } = parseMessage(msg);
                const match = text.match(/^Company Profile \(([^)]+)\):\n[\s\S]*?\n\nQuestion:\n([\s\S]*)$/);
                return (
                  <Message key={msg.id ?? `human-${index}`} from="user">
                    <MessageContent className="bg-primary text-primary-foreground group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">
                      {match && (
                        <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-md bg-primary-foreground/15 px-2 py-1 text-xs font-medium">
                          <FileTextIcon className="size-3.5 shrink-0" />
                          <span>{match[1]}</span>
                        </div>
                      )}
                      <p className="whitespace-pre-wrap">{match ? match[2] : text}</p>
                    </MessageContent>
                  </Message>
                );
              }
              if (!AIMessage.isInstance(msg)) return null;

              const { text, reasoning, matrix } = parseMessage(msg);
              const callIds = new Set((msg.tool_calls ?? []).map((c) => c.id).filter(Boolean));
              const msgTools = stream.toolCalls.filter((tc) => callIds.has(tc.id));
              if (!text && !reasoning && msgTools.length === 0) return null;

              return (
                <Message key={msg.id ?? `ai-${index}`} from="assistant">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                    <BotIcon className="size-3.5" />
                    <span>Orchestrator</span>
                  </div>
                  <MessageContent>
                    {reasoning && (
                      <Reasoning isStreaming={stream.isLoading && index === stream.messages.length - 1}>
                        <ReasoningTrigger />
                        <ReasoningContent>{reasoning}</ReasoningContent>
                      </Reasoning>
                    )}
                    {msgTools.map((tc) => (
                      <Tool key={tc.id} defaultOpen={false}>
                        <ToolHeader
                          type="dynamic-tool"
                          toolName={tc.name}
                          state={TOOL_STATE_MAP[tc.status] ?? "input-available"}
                        />
                        <ToolContent>
                          <ToolInput input={tc.args} />
                          <ToolOutput output={tc.output} errorText={tc.error} />
                        </ToolContent>
                      </Tool>
                    ))}
                    {matrix && matrix.criteria_scores.length > 0 && !isStopped ? (
                      <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-foreground">
                        <p className="mb-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                          Final Recommendation
                        </p>
                        <p className="mb-3 leading-relaxed">{matrix.recommendation}</p>
                        <p className="mb-2.5 text-xs text-muted-foreground">
                          Use the navigation bar above to view or download the Decision Matrix and Agent Reports:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            className="cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
                            onClick={() => onSelectScreen("matrix")}
                          >
                            <TableIcon className="mr-1.5 size-3.5" />
                            Open Decision Matrix
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="cursor-pointer"
                            onClick={() => onSelectScreen("reports")}
                          >
                            <FileTextIcon className="mr-1.5 size-3.5" />
                            Open Agent Reports
                          </Button>
                        </div>
                      </div>
                    ) : (
                      (matrix?.recommendation || text) && (
                        <MessageResponse>{matrix?.recommendation ?? text}</MessageResponse>
                      )
                    )}
                  </MessageContent>
                </Message>
              );
            })
          )}

          {Boolean(stream.error) && (
            <Message from="assistant">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-destructive">
                <BotIcon className="size-3.5" />
                <span>Orchestrator Error</span>
              </div>
              <MessageContent>
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                  {stream.error instanceof Error ? stream.error.message : String(stream.error)}
                </div>
              </MessageContent>
            </Message>
          )}

          {stream.isLoading && !stream.interrupt && (
            <Message from="assistant">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <BotIcon className="size-3.5" />
                <span>Orchestrator</span>
              </div>
              <MessageContent>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="size-2 animate-pulse rounded-full bg-primary" />
                  <span>The agent is thinking...</span>
                </div>
              </MessageContent>
            </Message>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="border-t border-border bg-muted/20 p-3">
        {isClosed ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-foreground">
              <LockIcon className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                This session is closed. Download your reports from the tabs above (if completed) or start a new chat.
              </span>
            </div>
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
        ) : pendingPrompt ? (
          <div className="rounded-lg border-2 border-primary/50 bg-primary/5 p-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-primary">
              <SendIcon className="size-3.5" />
              <span>Confirm Message Before Sending to Model</span>
            </div>
            <p className="mb-3 rounded border border-border bg-card p-2.5 text-xs whitespace-pre-wrap text-foreground">
              {pendingPrompt}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="cursor-pointer"
                onClick={() => void handleComposerAction("cancel")}
              >
                <XIcon className="mr-1 size-3.5" />
                Edit / Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                className="cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
                onClick={() => void handleComposerAction("confirm")}
              >
                <CheckIcon className="mr-1 size-3.5" />
                Confirm &amp; Send
              </Button>
            </div>
          </div>
        ) : (
          <PromptInput onSubmit={(m: PromptInputMessage) => void handleComposerAction("queue", m.text)}>
            <PromptInputTextarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a technical trade-off question (2+ options)..."
            />
            <PromptInputFooter>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,text/plain"
                  className="hidden"
                  onChange={(e) => void handleProfileUpload(e)}
                />
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  className="cursor-pointer"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <UploadIcon className="mr-1 size-3" />
                  {profileName || "Upload Profile (.txt)"}
                </Button>
                {profileName && (
                  <button
                    type="button"
                    aria-label="Remove profile file"
                    className="cursor-pointer text-muted-foreground hover:text-foreground"
                    onClick={() => {
                      setProfileName("");
                      setProfileText("");
                    }}
                  >
                    <XIcon className="size-3.5" />
                  </button>
                )}
              </div>
              <PromptInputSubmit
                className="cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
                status={stream.isLoading ? "streaming" : "ready"}
                onStop={() => void handleComposerAction("stop")}
              />
            </PromptInputFooter>
          </PromptInput>
        )}
      </div>
    </section>
  );
}
