export const DOC_ROOT_ID = '__doc_root__';

export type DocumentMode = 'plain' | 'agentic';
export type CardStatus = 'draft' | 'ready' | 'in-progress' | 'done' | 'blocked';
export type CardRole = 'context' | 'spec' | 'task' | 'constraint';
export type ActiveHighlightStyle = 'blue' | 'emerald' | 'violet' | 'amber';
export type CanvasTheme =
  | 'paper'
  | 'ocean'
  | 'dark'
  | 'solarized-dark'
  | 'solarized-light'
  | 'system';

export interface CardNode {
  id: string;              // Stable short slug/id, e.g., "auth-jwt"
  title: string;           // Mandatory card title (maps to ATX Heading text)
  body: string;            // Raw Markdown body (excluding the ATX heading line)
  status: CardStatus;      // First-class badge on every card
  role?: CardRole;         // Scaffolding: Only displayed when DocumentMode === 'agentic'
  parentId: string | null; // null for Column 1 (Root) cards
  order: number;           // Vertical index among siblings
  links: string[];         // Target card IDs extracted from [[#card-id|Title]]
}

export type SliceSessionStatus = 'idle' | 'running' | 'in_review' | 'merged' | 'blocked';

export type SliceInspectorTab = 'agent' | 'diffs' | 'history' | 'xml' | 'markdown' | 'raw';

export interface DeltaFileDiff {
  id: string;
  path: string;
  status: 'added' | 'modified' | 'deleted';
  insertions: number;
  deletions: number;
  summary: string;
  unifiedDiff: string;
  reviewState?: 'pending' | 'approved' | 'changes_requested';
}

export interface DeltaCommit {
  sha: string;
  message: string;
  author: string;
  timestamp: string;
  branch: string;
  stats: {
    filesChanged: number;
    insertions: number;
    deletions: number;
  };
}

export interface SakubanSpecMutation {
  id: string;
  type: 'update_card' | 'create_child';
  targetCardId: string;
  title: string;
  body: string;
  role?: CardRole;
  status?: CardStatus;
  rationale: string;
  applied?: boolean;
}

export type AgentProviderKind = 'deepseek' | 'gemini' | 'openai' | 'anthropic';

export type GeminiModelId =
  | 'deepseek-flash'
  | 'deepseek-v4-pro'
  | 'gemini-3.8-flash'
  | 'gemini-3.1-flash-lite'
  | 'gemini-4-argon'
  | 'claude-3-5-sonnet'
  | 'gpt-4o';

export type AgentModelId = GeminiModelId;

export type SliceAgentRole =
  | 'implementer'
  | 'architect'
  | 'decomposer'
  | 'fast_reviewer';

export type SliceActionPreset =
  | 'implement'
  | 'implement_full_spec'
  | 'decompose'
  | 'sync_spec'
  | 'fast_qa'
  | 'chat';

export interface AgentTokenUsage {
  promptTokens: number;
  completionTokens: number;
  thoughtsTokens?: number;
  totalTokens: number;
  model?: string;
  provider?: AgentProviderKind;
  isActual?: boolean;
  isLive?: boolean;
}

export interface SliceAgentMessage {
  id: string;
  sender: 'user' | 'agent' | 'system';
  authorName: string;
  timestamp: string;
  content: string;
  sliceSnapshotTokens: number;
  tokenUsage?: AgentTokenUsage;
  agentRole?: SliceAgentRole;
  actionPreset?: SliceActionPreset;
  commit?: DeltaCommit;
  fileDiffs?: DeltaFileDiff[];
  specMutations?: SakubanSpecMutation[];
}

export interface SliceAgentSession {
  sliceCardId: string;
  scope: 'active' | 'all';
  worktreeBranch: string;
  status: SliceSessionStatus;
  connectedAgent: string;
  selectedModel?: GeminiModelId;
  selectedRole?: SliceAgentRole;
  updatedAt: string;
  messages: SliceAgentMessage[];
}

export interface DocumentState {
  title: string;
  mode: DocumentMode;
  cards: Record<string, CardNode>;
  sliceSessions?: Record<string, SliceAgentSession>;
}

// Phase 2 Scaffolding: Generic Provider-Agnostic Agent Interface (Vercel AI SDK compatible)
export interface AgentDecompositionResult {
  title: string;
  body: string;
  role: CardRole;
}

export interface AgentDecompositionResponse {
  cards: Array<AgentDecompositionResult>;
  tokenUsage: AgentTokenUsage;
}

export interface AgentProviderAdapter {
  id: string;
  name: string;
  description: string;
  decomposeCard: (
    compiledSliceXml: string,
    targetCard: CardNode,
    customPrompt?: string
  ) => Promise<AgentDecompositionResponse>;
}

export interface SliceCompileOptions {
  linkDepth?: 1 | 2;
  includeImmediateChildren?: boolean;
  includeImmediateSiblings?: boolean;
  tokenBudget?: number;
}

export interface ContextSliceResult {
  cardId: string;
  targetCard: CardNode;
  ancestorChain: CardNode[];
  explicitLinks: CardNode[];
  immediateChildren?: CardNode[];
  immediateSiblings?: CardNode[];
  markdownSlice: string;
  xmlSlice: string;
  charCount: number;
  tokenEstimate: number;
  tokenBudget?: number;
  isOverBudget?: boolean;
}

export interface FullDocumentSliceResult {
  scope: 'all';
  title: string;
  totalCards: number;
  rootCards: CardNode[];
  allCards: CardNode[];
  explicitLinks: CardNode[];
  markdownSlice: string;
  xmlSlice: string;
  charCount: number;
  tokenEstimate: number;
}

export const PROJECT_ROOT_ID = '__project_root__';

export type WorkspaceViewMode = 'project' | 'document' | 'storybook';
export type ProjectNodeType = 'folder' | 'document';

export type NativePlatformKind =
  | 'tauri-desktop'
  | 'capacitor-mobile'
  | 'ios-webkit'
  | 'android-saf'
  | 'web-fsa'
  | 'web-fallback';

export interface NativePickedFile {
  name: string;
  relativePath?: string;
  content: string;
  lastModified?: number;
}

export interface NativeFilePickerCapabilities {
  platform: NativePlatformKind;
  label: string;
  supportsDirectoryPicker: boolean;
  supportsNativeSaveInPlace: boolean;
  supportsMobileShareSheet: boolean;
}

export interface ProjectFileNode {
  id: string;
  name: string;
  type: ProjectNodeType;
  parentId: string | null;
  order: number;
  updatedAt: string;
  description?: string;
  document?: DocumentState;
  nativePath?: string;
}

export interface ProjectWorkspaceState {
  version: number;
  projectTitle: string;
  projectDescription: string;
  activeView: WorkspaceViewMode;
  activeNodeId: string;
  openDocumentNodeId: string;
  nodes: Record<string, ProjectFileNode>;
}

// Storage adapter interface for browser local storage and native Tauri v2 / Bun compatibility
export interface StorageAdapter {
  loadDocument: () => Promise<DocumentState | null>;
  saveDocument: (doc: DocumentState) => Promise<void>;
  exportMarkdown: (filename: string, content: string) => Promise<void>;
  importMarkdown: () => Promise<string | null>;
  loadProjectWorkspace?: () => Promise<ProjectWorkspaceState>;
  saveProjectWorkspace?: (workspace: ProjectWorkspaceState) => Promise<void>;
}

