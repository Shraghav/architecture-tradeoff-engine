import type { Thread } from "@langchain/langgraph-sdk";
import type { AnyStream, SubagentDiscoverySnapshot } from "@langchain/react";
import type { NavScreen } from "@/interfaces/AgentStatus";

export interface AppNavbarProps {
  activeScreen: NavScreen;
  darkMode: boolean;
  threadCount: number;
  matrixReady: boolean;
  reportCount: number;
  onSelectScreen: (screen: NavScreen) => void;
  onNewChat: () => void;
  onToggleTheme: () => void;
}

export interface EmptyStateGateProps {
  title: string;
  hasMessages: boolean;
  statusLabel: string;
  onNavigateChat: () => void;
}

export interface ChatPanelProps {
  stream: AnyStream;
  onThreadCreated: (threadId: string) => void;
  onNewChat: () => void;
  onSelectScreen: (screen: NavScreen) => void;
  onError: (message: string) => void;
}

export interface WeightApprovalCardProps {
  stream: AnyStream;
  onError: (message: string) => void;
}

export interface SubagentPanelsProps {
  stream: AnyStream;
}

export interface SubagentCardProps {
  stream: AnyStream;
  subagent: SubagentDiscoverySnapshot;
}

export interface SubagentCollectorProps {
  stream: AnyStream;
  subagent: SubagentDiscoverySnapshot;
  onCollect: (files: Record<string, string>) => void;
}

export interface ChatScreenProps {
  stream: AnyStream;
  onThreadCreated: (threadId: string) => void;
  onNewChat: () => void;
  onSelectScreen: (screen: NavScreen) => void;
  onError: (message: string) => void;
}

export interface DecisionMatrixScreenProps {
  stream: AnyStream;
  onSelectScreen: (screen: NavScreen) => void;
  onError: (message: string) => void;
}

export interface ReportsScreenProps {
  stream: AnyStream;
  reportFiles: Record<string, string>;
  onSelectScreen: (screen: NavScreen) => void;
  onError: (message: string) => void;
}

export interface HistoryScreenProps {
  threads: Thread[];
  activeThreadId: string | null;
  onRefresh: () => Promise<void>;
  onSelectThread: (threadId: string) => void;
  onDeleteThread: (e: React.MouseEvent<HTMLButtonElement>, threadId: string) => Promise<void>;
  onNewChat: () => void;
}
