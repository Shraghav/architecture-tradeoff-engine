import type { Thread } from "@langchain/langgraph-sdk";
import { useMessages, useStream, useToolCalls } from "@langchain/react";
import { AlertCircleIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AppNavbar } from "@/components/AppNavbar";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { NavScreen } from "@/interfaces/AgentStatus";
import type { SubagentCollectorProps } from "@/interfaces/ComponentProps";
import { ChatScreen } from "@/screens/ChatScreen";
import { DecisionMatrixScreen } from "@/screens/DecisionMatrixScreen";
import { HistoryScreen } from "@/screens/HistoryScreen";
import { ReportsScreen } from "@/screens/ReportsScreen";
import { collectReportFiles, getAgentStatus } from "@/services/messageService";
import { deleteThread, loadThreads } from "@/services/threadService";

const API_URL = import.meta.env.VITE_LANGGRAPH_API_URL || "http://localhost:2024";
const ASSISTANT_ID = import.meta.env.VITE_LANGGRAPH_ASSISTANT_ID || "decision_engine";
const API_KEY = import.meta.env.VITE_LANGSMITH_API_KEY || undefined;

/**
 * Background listener collecting generated markdown report contents from each subagent.
 */
function SubagentCollector({ stream, subagent, onCollect }: SubagentCollectorProps) {
  const toolCalls = useToolCalls(stream, subagent);
  const messages = useMessages(stream, subagent);

  useEffect(() => {
    try {
      const files = collectReportFiles(toolCalls, messages, subagent.name, subagent.output);
      if (Object.keys(files).length > 0) onCollect(files);
    } catch {
      // Ignore partial streaming arguments
    }
  }, [toolCalls, messages, subagent.name, subagent.output, onCollect]);

  return null;
}

/**
 * Root application shell managing LangGraph stream connection, theme, saved threads, and 4 screens.
 */
export function App() {
  const [activeScreen, setActiveScreen] = useState<NavScreen>("chat");
  const [uiError, setUiError] = useState<string | null>(null);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [subagentFiles, setSubagentFiles] = useState<Record<string, string>>({});
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem("decision-engine-theme") === "dark";
    } catch {
      return false;
    }
  });
  const [threadId, setThreadId] = useState<string | null>(() => {
    try {
      return new URLSearchParams(window.location.search).get("threadId") || localStorage.getItem("decision-engine-last-thread");
    } catch {
      return null;
    }
  });

  /**
   * Sync the active thread ID to state, localStorage, and browser URL query string.
   */
  const handleThreadChange = useCallback((nextId: string | null) => {
    try {
      setThreadId((prev) => {
        if (prev !== nextId) setSubagentFiles({});
        return nextId;
      });
      if (nextId) localStorage.setItem("decision-engine-last-thread", nextId);
      else localStorage.removeItem("decision-engine-last-thread");

      const url = new URL(window.location.href);
      if (nextId) url.searchParams.set("threadId", nextId);
      else url.searchParams.delete("threadId");
      window.history.replaceState({}, "", url.toString());
    } catch {
      // Ignore storage or URL errors
    }
  }, []);

  const stream = useStream({
    apiUrl: API_URL,
    assistantId: ASSISTANT_ID,
    apiKey: API_KEY,
    threadId,
    onThreadId: handleThreadChange,
  });

  useEffect(() => {
    try {
      document.documentElement.classList.toggle("dark", darkMode);
      localStorage.setItem("decision-engine-theme", darkMode ? "dark" : "light");
    } catch {
      // Ignore theme storage errors
    }
  }, [darkMode]);

  /**
   * Refresh saved conversation threads from LangGraph persistence.
   */
  const refreshThreads = useCallback(async () => {
    try {
      setThreads(await loadThreads(stream.client));
    } catch (err) {
      setUiError(err instanceof Error ? err.message : "Failed to load conversation history.");
    }
  }, [stream.client]);

  useEffect(() => {
    void refreshThreads();
  }, [refreshThreads, stream.isLoading, threadId]);

  /**
   * Record a safe UI error message from child handlers.
   */
  const handleError = useCallback((message: string) => {
    try {
      setUiError(message);
    } catch {
      setUiError("An unexpected UI error occurred.");
    }
  }, []);

  /**
   * Merge collected subagent markdown report outputs safely.
   */
  const handleCollectReports = useCallback((files: Record<string, string>) => {
    try {
      setSubagentFiles((prev) => ({ ...prev, ...files }));
    } catch {
      // Ignore merge error
    }
  }, []);

  /**
   * Start a fresh chat session on the Chat Window screen.
   */
  function handleNewChat() {
    try {
      handleThreadChange(null);
      setActiveScreen("chat");
    } catch (err) {
      handleError(err instanceof Error ? err.message : "Failed to start new chat.");
    }
  }

  /**
   * Switch to a saved historical conversation thread.
   */
  function handleSelectThread(id: string) {
    try {
      handleThreadChange(id);
      setActiveScreen("chat");
    } catch (err) {
      handleError(err instanceof Error ? err.message : "Failed to load selected thread.");
    }
  }

  /**
   * Delete a saved thread from LangGraph storage.
   */
  async function handleDeleteThread(e: React.MouseEvent<HTMLButtonElement>, id: string) {
    try {
      e.stopPropagation();
      await deleteThread(stream.client, id);
      setThreads((prev) => prev.filter((t) => t.thread_id !== id));
      if (threadId === id) handleNewChat();
    } catch (err) {
      handleError(err instanceof Error ? err.message : "Failed to delete session.");
    }
  }

  /**
   * Toggle between Light and Dark themes.
   */
  function handleToggleTheme() {
    try {
      setDarkMode((prev) => !prev);
    } catch (err) {
      handleError(err instanceof Error ? err.message : "Failed to toggle theme.");
    }
  }

  const reportFiles = { ...collectReportFiles(stream.toolCalls), ...subagentFiles };
  const isDone = getAgentStatus(stream).tone === "done";
  const activeError =
    uiError ?? (stream.error instanceof Error ? stream.error.message : stream.error ? String(stream.error) : null);

  return (
    <TooltipProvider>
      <div className="min-h-screen w-full bg-background text-foreground">
        {[...stream.subagents.values()].map((subagent) => (
          <SubagentCollector
            key={subagent.id}
            stream={stream}
            subagent={subagent}
            onCollect={handleCollectReports}
          />
        ))}

        <AppNavbar
          activeScreen={activeScreen}
          darkMode={darkMode}
          threadCount={threads.length}
          matrixReady={isDone}
          reportCount={isDone ? Object.keys(reportFiles).length : 0}
          onSelectScreen={setActiveScreen}
          onNewChat={handleNewChat}
          onToggleTheme={handleToggleTheme}
        />

        {activeError && (
          <div className="w-full px-4 pt-3">
            <div className="flex items-center justify-between rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-2 text-xs text-destructive">
              <div className="flex items-center gap-2">
                <AlertCircleIcon className="size-4 shrink-0" />
                <span>{activeError}</span>
              </div>
              {uiError && (
                <Button type="button" size="xs" variant="ghost" className="cursor-pointer underline" onClick={() => setUiError(null)}>
                  Dismiss
                </Button>
              )}
            </div>
          </div>
        )}

        <main className="w-full p-4">
          {activeScreen === "chat" && (
            <ChatScreen
              stream={stream}
              onThreadCreated={handleThreadChange}
              onNewChat={handleNewChat}
              onSelectScreen={setActiveScreen}
              onError={handleError}
            />
          )}
          {activeScreen === "matrix" && (
            <DecisionMatrixScreen stream={stream} onSelectScreen={setActiveScreen} onError={handleError} />
          )}
          {activeScreen === "reports" && (
            <ReportsScreen
              stream={stream}
              reportFiles={reportFiles}
              onSelectScreen={setActiveScreen}
              onError={handleError}
            />
          )}
          {activeScreen === "history" && (
            <HistoryScreen
              threads={threads}
              activeThreadId={threadId}
              onRefresh={refreshThreads}
              onSelectThread={handleSelectThread}
              onDeleteThread={handleDeleteThread}
              onNewChat={handleNewChat}
            />
          )}
        </main>
      </div>
    </TooltipProvider>
  );
}

export default App;
