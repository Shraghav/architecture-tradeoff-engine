import { DownloadIcon, FileTextIcon } from "lucide-react";
import { useState } from "react";
import { MessageResponse } from "@/components/ai-elements/message";
import { REPORT_TABS } from "@/components/constants";
import { EmptyStateGate } from "@/components/EmptyStateGate";
import { Button } from "@/components/ui/button";
import type { ReportsScreenProps } from "@/interfaces/ComponentProps";
import { downloadReport } from "@/services/downloadService";
import { getAgentStatus } from "@/services/messageService";

/**
 * Agent Reports screen displaying Orchestrator, Decision Brief, Advocate, and Skeptic reports with downloads.
 */
export function ReportsScreen({
  stream,
  reportFiles,
  onSelectScreen,
  onError,
}: ReportsScreenProps) {
  const [activeTab, setActiveTab] = useState("orchestrator");

  const activity = getAgentStatus(stream);
  const availableTabs = REPORT_TABS.filter((tab) => Boolean(reportFiles[tab.key]));
  const currentTab = availableTabs.find((tab) => tab.key === activeTab) ?? availableTabs[0];

  /**
   * Download the selected markdown report file.
   */
  function handleDownload(key: string, filename: string) {
    try {
      const content = reportFiles[key];
      if (!content) return;
      downloadReport(filename, content, "text/markdown;charset=utf-8");
    } catch (err) {
      onError(err instanceof Error ? err.message : `Failed to download ${filename}.`);
    }
  }

  if (activity.tone !== "done" || !currentTab) {
    return (
      <EmptyStateGate
        title="Agent Reports"
        hasMessages={stream.messages.length > 0}
        statusLabel={activity.label}
        onNavigateChat={() => onSelectScreen("chat")}
      />
    );
  }

  return (
    <section className="flex h-[calc(100vh-7.5rem)] flex-col overflow-hidden rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-base font-semibold text-foreground">
          <FileTextIcon className="size-5 text-primary" />
          <span>Agent Reports</span>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-2">
          {availableTabs.map((tab) => (
            <div key={tab.key} className="inline-flex items-center rounded-lg border border-border bg-background/50">
              <Button
                type="button"
                size="sm"
                variant={currentTab.key === tab.key ? "default" : "ghost"}
                className="cursor-pointer rounded-r-none border-0"
                onClick={() => setActiveTab(tab.key)}
              >
                {tab.label}
              </Button>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                className="cursor-pointer rounded-l-none border-l border-border text-muted-foreground hover:text-foreground"
                title={`Download ${tab.filename}`}
                aria-label={`Download ${tab.label}`}
                onClick={() => handleDownload(tab.key, tab.filename)}
              >
                <DownloadIcon className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto rounded-xl border border-border bg-background/70 p-5 text-sm leading-relaxed text-foreground">
        <MessageResponse>{reportFiles[currentTab.key] ?? ""}</MessageResponse>
      </div>
    </section>
  );
}
