import {
  FileTextIcon,
  GitBranchIcon,
  HistoryIcon,
  MessageSquareIcon,
  MoonIcon,
  PlusIcon,
  SunIcon,
  TableIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AppNavbarProps } from "@/interfaces/ComponentProps";

/**
 * Top navigation bar switching across the 4 primary screens, New Chat, and Light/Dark theme.
 */
export function AppNavbar({
  activeScreen,
  darkMode,
  threadCount,
  matrixReady,
  reportCount,
  onSelectScreen,
  onNewChat,
  onToggleTheme,
}: AppNavbarProps) {
  return (
    <header className="sticky top-0 z-20 w-full border-b border-border bg-card/95 px-4 py-2.5 backdrop-blur">
      <div className="flex w-full flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
            <GitBranchIcon className="size-4" />
          </div>
          <h1 className="text-sm font-bold tracking-tight sm:text-base">Decision Engine</h1>
          <Button type="button" size="sm" variant="outline" className="ml-2 cursor-pointer" onClick={onNewChat}>
            <PlusIcon className="mr-1 size-3.5" />
            New Chat
          </Button>
        </div>

        <nav className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border bg-muted/50 p-1">
          <Button
            type="button"
            size="sm"
            variant={activeScreen === "chat" ? "default" : "ghost"}
            className="cursor-pointer"
            onClick={() => onSelectScreen("chat")}
          >
            <MessageSquareIcon className="mr-1.5 size-3.5" />
            Chat Window
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeScreen === "matrix" ? "default" : "ghost"}
            className="cursor-pointer"
            onClick={() => onSelectScreen("matrix")}
          >
            <TableIcon className="mr-1.5 size-3.5" />
            Decision Matrix
            {matrixReady && <span className="ml-1.5 size-2 rounded-full bg-emerald-400" />}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeScreen === "reports" ? "default" : "ghost"}
            className="cursor-pointer"
            onClick={() => onSelectScreen("reports")}
          >
            <FileTextIcon className="mr-1.5 size-3.5" />
            Agent Reports
            {reportCount > 0 && (
              <Badge variant="secondary" className="ml-1.5 px-1.5 py-0 text-[10px]">
                {reportCount}
              </Badge>
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeScreen === "history" ? "default" : "ghost"}
            className="cursor-pointer"
            onClick={() => onSelectScreen("history")}
          >
            <HistoryIcon className="mr-1.5 size-3.5" />
            History ({threadCount})
          </Button>
        </nav>

        <Button type="button" size="sm" variant="outline" className="cursor-pointer" onClick={onToggleTheme}>
          {darkMode ? (
            <>
              <SunIcon className="mr-1.5 size-3.5 text-amber-400" />
              Light
            </>
          ) : (
            <>
              <MoonIcon className="mr-1.5 size-3.5 text-primary" />
              Dark
            </>
          )}
        </Button>
      </div>
    </header>
  );
}
