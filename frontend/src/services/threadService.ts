import type { Client, Thread } from "@langchain/langgraph-sdk";

/**
 * Fetch saved non-empty UI conversation threads ordered by most recently updated.
 */
export async function loadThreads(client: Client): Promise<Thread[]> {
  try {
    const list = await client.threads.search({
      metadata: { app: "decision_engine_ui" },
      limit: 25,
      sortBy: "updated_at",
      sortOrder: "desc",
    });
    return list.filter((t) => {
      const vals = t.values as Record<string, unknown> | undefined;
      return Array.isArray(vals?.messages) && vals.messages.length > 0;
    });
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : "Failed to load conversation history.");
  }
}

/**
 * Delete a saved conversation thread from LangGraph storage.
 */
export async function deleteThread(client: Client, threadId: string): Promise<void> {
  try {
    await client.threads.delete(threadId);
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : "Failed to delete session.");
  }
}

/**
 * Extract a short preview title from a saved LangGraph thread's first user message.
 */
export function getThreadTitle(thread: Thread): string {
  try {
    const messages = (thread.values as Record<string, unknown> | undefined)?.messages as
      | Array<Record<string, unknown>>
      | undefined;
    const firstUser = messages?.find((m) => m.type === "human" || m.role === "user");
    const content = firstUser?.content;
    if (typeof content === "string" && content.trim()) {
      return content.trim().slice(0, 72);
    }
    return `Session ${thread.thread_id.slice(0, 8)}`;
  } catch {
    return `Session ${thread.thread_id.slice(0, 8)}`;
  }
}
