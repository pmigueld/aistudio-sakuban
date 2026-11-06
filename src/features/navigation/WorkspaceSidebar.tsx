import React from 'react';
import {
  CanvasTheme,
  DocumentMode,
  WorkspaceViewMode,
} from '../../types';
import { Button, Kbd, Separator } from '../../components/ui';
import {
  FolderTree,
  FileText,
  Feather,
  Sparkles,
  BookOpen,
  FolderOpen,
  HardDriveDownload,
  Code2,
  Download,
  Sliders,
  PanelLeftClose,
  PanelLeftOpen,
  Cpu,
  Search,
  Blocks,
} from 'lucide-react';

export interface SidebarDocumentSummary {
  id: string;
  name: string;
  title: string;
  path: string;
  mode: DocumentMode;
}

export interface WorkspaceSidebarProps {
  workspaceView: WorkspaceViewMode;
  onChangeWorkspaceView: (view: WorkspaceViewMode) => void;
  documentMode: DocumentMode;
  onToggleMode: (mode: DocumentMode) => void;
  readOnly: boolean;
  onToggleReadOnly: () => void;
  canvasTheme: CanvasTheme;
  documentCount: number;
  documents: SidebarDocumentSummary[];
  openDocumentNodeId: string;
  onSelectDocument: (docNodeId: string) => void;
  onOpenInspectSlice: (scope?: 'active' | 'all') => void;
  onOpenSearch?: () => void;
  onNativeOpenFiles: () => void;
  onNativeMountDirectory: () => void;
  onOpenRawMdModal: () => void;
  onExportMarkdown: () => void;
  onOpenOptionsModal: () => void;
  isCollapsed: boolean;
  onToggleCollapsed: () => void;
}

const THEME_LABELS: Record<CanvasTheme, string> = {
  ocean: 'Ocean',
  paper: 'Paper',
  dark: 'Dark Studio',
  'solarized-dark': 'Solarized Dark',
  'solarized-light': 'Solarized Light',
  system: 'Auto',
};

export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  workspaceView,
  onChangeWorkspaceView,
  documentMode,
  onToggleMode,
  readOnly,
  onToggleReadOnly,
  canvasTheme,
  documentCount,
  documents,
  openDocumentNodeId,
  onSelectDocument,
  onOpenInspectSlice,
  onOpenSearch,
  onNativeOpenFiles,
  onNativeMountDirectory,
  onOpenRawMdModal,
  onExportMarkdown,
  onOpenOptionsModal,
  isCollapsed,
  onToggleCollapsed,
}) => {
  return (
    <>
      {/* Desktop & Tablet Left Navigation Rail / Sidebar */}
      <aside
        aria-label="Workspace Navigation Sidebar"
        className={`workspace-sidebar hidden md:flex flex-col shrink-0 select-none z-10 border-r border-stone-300/90 dark:border-zinc-800 bg-stone-100/95 dark:bg-zinc-900/95 text-stone-800 dark:text-zinc-200 transition-[width] duration-150 ease-out ${
          isCollapsed ? 'w-14' : 'w-60'
        }`}
      >
        <div className="flex-1 overflow-y-auto overflow-x-hidden py-3 px-2 space-y-5">
          {/* QUICK SEARCH & JUMP TO SECTION */}
          {onOpenSearch && (
            <div>
              <Button
                variant="recessed"
                size="sm"
                onClick={onOpenSearch}
                className={`w-full ${
                  isCollapsed ? 'justify-center px-0' : 'justify-between px-2.5'
                }`}
                title="Search & Jump to Section (⌘K / Ctrl+K)"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <Search className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                  {!isCollapsed && <span className="truncate font-medium">Search Sections...</span>}
                </span>
                {!isCollapsed && <Kbd variant="subtle">⌘K</Kbd>}
              </Button>
            </div>
          )}

          {/* GROUP 1: WORKSPACE VIEWS */}
          <div>
            {!isCollapsed && (
              <div className="px-2.5 pb-1.5 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                <span>Workspace</span>
                <span className="tabular-nums">{documentCount} specs</span>
              </div>
            )}
            <div className="space-y-1">
              <Button
                variant={workspaceView === 'project' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => onChangeWorkspaceView('project')}
                className={`w-full ${
                  isCollapsed ? 'justify-center px-0' : 'justify-between px-2.5'
                }`}
                title="Project Files — Top-Level Miller-Column File & Specification Organization"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <FolderTree className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  {!isCollapsed && <span className="truncate">Project Files</span>}
                </span>
                {!isCollapsed && (
                  <span className="text-[11px] font-mono tabular-nums text-stone-400 dark:text-zinc-500">
                    {documentCount}
                  </span>
                )}
              </Button>

              <Button
                variant={workspaceView === 'document' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => onChangeWorkspaceView('document')}
                className={`w-full ${
                  isCollapsed ? 'justify-center px-0' : 'justify-between px-2.5'
                }`}
                title="Active Specification Outliner — 2D Miller-Column Card Canvas"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  {!isCollapsed && <span className="truncate">Spec Outliner</span>}
                </span>
                {!isCollapsed && workspaceView === 'document' && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                )}
              </Button>

              <Button
                variant={workspaceView === 'storybook' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => onChangeWorkspaceView('storybook')}
                className={`w-full ${
                  isCollapsed ? 'justify-center px-0' : 'justify-between px-2.5'
                }`}
                title="ShadCN UI Component Library & Interactive Storybook Workbench"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Blocks className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  {!isCollapsed && <span className="truncate">UI Library / Storybook</span>}
                </span>
                {!isCollapsed && (
                  <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                    CSF3
                  </span>
                )}
              </Button>
            </div>

            {/* Quick Specification Switcher when Sidebar is Expanded */}
            {!isCollapsed && documents.length > 0 && (
              <div className="mt-2 pt-2 border-t border-stone-200/80 dark:border-zinc-800/80">
                <div className="px-2.5 pb-1 text-[10px] font-mono uppercase tracking-wider text-stone-400 dark:text-zinc-500">
                  Specifications
                </div>
                <div className="space-y-0.5 max-h-36 overflow-y-auto pr-0.5">
                  {documents.map((spec) => {
                    const isCurrent = spec.id === openDocumentNodeId;
                    return (
                      <button
                        key={spec.id}
                        type="button"
                        onClick={() => onSelectDocument(spec.id)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1 rounded-[4px] text-[11px] transition-colors cursor-pointer text-left ${
                          isCurrent && workspaceView === 'document'
                            ? 'bg-amber-500/15 dark:bg-amber-400/15 text-amber-950 dark:text-amber-200 font-semibold'
                            : isCurrent
                            ? 'bg-stone-200/70 dark:bg-zinc-800/70 text-stone-900 dark:text-zinc-200 font-medium'
                            : 'text-stone-600 dark:text-zinc-400 hover:bg-stone-200/50 dark:hover:bg-zinc-800/50 hover:text-stone-900 dark:hover:text-zinc-200'
                        }`}
                        title={`${spec.title} (/${spec.path})`}
                      >
                        <span className="truncate font-mono">{spec.name}</span>
                        {spec.mode === 'agentic' && (
                          <Sparkles className="w-3 h-3 shrink-0 text-purple-600 dark:text-purple-400" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <Separator />

          {/* GROUP 2: AUTHORING & READER MODES */}
          <div>
            {!isCollapsed && (
              <div className="px-2.5 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                Authoring Mode
              </div>
            )}
            <div className="space-y-1">
              <Button
                variant={documentMode === 'plain' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => onToggleMode('plain')}
                className={`w-full ${
                  isCollapsed ? 'justify-center px-0' : 'justify-between px-2.5'
                }`}
                title="Plain Outliner Mode — Distraction-free specification authoring"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Feather className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  {!isCollapsed && <span className="truncate">Plain Outliner</span>}
                </span>
                {!isCollapsed && documentMode === 'plain' && (
                  <span className="text-[10px] font-mono text-stone-400 dark:text-zinc-500">
                    Active
                  </span>
                )}
              </Button>

              <Button
                variant={documentMode === 'agentic' ? 'agentic' : 'ghost'}
                size="sm"
                onClick={() => onToggleMode('agentic')}
                className={`w-full ${
                  isCollapsed ? 'justify-center px-0' : 'justify-between px-2.5'
                }`}
                title="Agentic Slice Mode — Context-Slice Worktrees, Agent Threads, Commits & Diffs"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Sparkles
                    className={`w-4 h-4 shrink-0 ${
                      documentMode === 'agentic'
                        ? 'text-white'
                        : 'text-purple-600 dark:text-purple-400'
                    }`}
                  />
                  {!isCollapsed && <span className="truncate">Agentic Slice</span>}
                </span>
                {!isCollapsed && documentMode === 'agentic' && (
                  <span className="text-[10px] font-mono text-white/90">Active</span>
                )}
              </Button>

              <Button
                variant={readOnly ? 'depressed' : 'ghost'}
                size="sm"
                onClick={onToggleReadOnly}
                aria-pressed={readOnly}
                className={`w-full ${
                  isCollapsed ? 'justify-center px-0' : 'justify-between px-2.5'
                }`}
                title={
                  readOnly
                    ? 'Seamless Reader Active — Click to return to editing'
                    : 'Seamless Reader (Read-Only) — Fades card chrome for continuous reading and text selection'
                }
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <BookOpen
                    className={`w-4 h-4 shrink-0 ${
                      readOnly
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-stone-500 dark:text-zinc-400'
                    }`}
                  />
                  {!isCollapsed && (
                    <span className="truncate">
                      {readOnly ? 'Reading Mode' : 'Seamless Reader'}
                    </span>
                  )}
                </span>
                {!isCollapsed && (
                  <span className="text-[10px] font-mono text-stone-400 dark:text-zinc-500">
                    {readOnly ? 'ON' : 'OFF'}
                  </span>
                )}
              </Button>
            </div>
          </div>

          <Separator />

          {/* GROUP 3: FILE & MARKDOWN I/O */}
          <div>
            {!isCollapsed && (
              <div className="px-2.5 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                File & Sync
              </div>
            )}
            <div className="space-y-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={onNativeOpenFiles}
                className={`w-full ${
                  isCollapsed ? 'justify-center px-0' : 'justify-start gap-2.5 px-2.5'
                }`}
                title="Open Local Markdown File(s) via Native File Picker"
              >
                <FolderOpen className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                {!isCollapsed && <span className="truncate">Open File(s)...</span>}
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={onNativeMountDirectory}
                className={`w-full ${
                  isCollapsed ? 'justify-center px-0' : 'justify-start gap-2.5 px-2.5'
                }`}
                title="Mount Folder Tree of Markdown Specifications"
              >
                <HardDriveDownload className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                {!isCollapsed && <span className="truncate">Mount Folder...</span>}
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={onOpenRawMdModal}
                className={`w-full ${
                  isCollapsed ? 'justify-center px-0' : 'justify-start gap-2.5 px-2.5'
                }`}
                title="Bi-Directional Raw Markdown Editor & Importer"
              >
                <Code2 className="w-4 h-4 shrink-0 text-stone-500 dark:text-zinc-400" />
                {!isCollapsed && <span className="truncate">Raw Markdown</span>}
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={onExportMarkdown}
                className={`w-full ${
                  isCollapsed ? 'justify-center px-0' : 'justify-start gap-2.5 px-2.5'
                }`}
                title="Save / Export Active Specification as .md"
              >
                <Download className="w-4 h-4 shrink-0 text-stone-500 dark:text-zinc-400" />
                {!isCollapsed && <span className="truncate">Save / Export .md</span>}
              </Button>
            </div>
          </div>
        </div>

        {/* GROUP 4: APPEARANCE, OPTIONS & COLLAPSE RAIL FOOTER */}
        <div className="p-2 border-t border-stone-300/90 dark:border-zinc-800 bg-stone-200/40 dark:bg-zinc-900/80 space-y-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={onOpenOptionsModal}
            className={`w-full ${
              isCollapsed ? 'justify-center px-0' : 'justify-between px-2.5'
            }`}
            title={`Theme & Workspace Options (Current theme: ${THEME_LABELS[canvasTheme]})`}
          >
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <Sliders className="w-4 h-4 shrink-0 text-stone-600 dark:text-zinc-400" />
              {!isCollapsed && <span className="truncate font-medium">Theme & Options</span>}
            </span>
            {!isCollapsed && (
              <span className="text-[10px] font-mono text-stone-500 dark:text-zinc-400 truncate max-w-[72px]">
                {THEME_LABELS[canvasTheme]}
              </span>
            )}
          </Button>

          <Button
            variant="ghost"
            size="xs"
            onClick={onToggleCollapsed}
            className={`w-full ${
              isCollapsed ? 'justify-center px-0' : 'justify-between px-2.5'
            }`}
            title={isCollapsed ? 'Expand Left Sidebar' : 'Collapse Left Sidebar to Icon Rail'}
          >
            <span className="inline-flex items-center gap-2.5">
              {isCollapsed ? (
                <PanelLeftOpen className="w-4 h-4 shrink-0" />
              ) : (
                <PanelLeftClose className="w-4 h-4 shrink-0" />
              )}
              {!isCollapsed && <span>Collapse Sidebar</span>}
            </span>
          </Button>
        </div>
      </aside>

      {/* Mobile Responsive Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Workspace Bottom Toolbar"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 flex items-center justify-around px-2 py-1.5 bg-stone-100/95 dark:bg-zinc-900/95 backdrop-blur-xs border-t border-stone-300/90 dark:border-zinc-800 text-stone-700 dark:text-zinc-200 select-none"
      >
        <button
          type="button"
          onClick={() => onChangeWorkspaceView('project')}
          className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-[5px] text-[10px] font-medium cursor-pointer whitespace-nowrap ${
            workspaceView === 'project'
              ? 'text-amber-700 dark:text-amber-300 font-semibold bg-amber-500/15'
              : 'text-stone-600 dark:text-zinc-400'
          }`}
        >
          <FolderTree className="w-4 h-4" />
          <span>Files ({documentCount})</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeWorkspaceView('document')}
          className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-[5px] text-[10px] font-medium cursor-pointer whitespace-nowrap ${
            workspaceView === 'document'
              ? 'text-amber-700 dark:text-amber-300 font-semibold bg-amber-500/15'
              : 'text-stone-600 dark:text-zinc-400'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Outliner</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeWorkspaceView('storybook')}
          className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-[5px] text-[10px] font-medium cursor-pointer whitespace-nowrap ${
            workspaceView === 'storybook'
              ? 'text-amber-700 dark:text-amber-300 font-semibold bg-amber-500/15'
              : 'text-stone-600 dark:text-zinc-400'
          }`}
        >
          <Blocks className="w-4 h-4" />
          <span>Storybook</span>
        </button>

        {onOpenSearch && (
          <button
            type="button"
            onClick={onOpenSearch}
            className="flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-[5px] text-[10px] font-medium text-stone-600 dark:text-zinc-400 cursor-pointer whitespace-nowrap"
          >
            <Search className="w-4 h-4" />
            <span>Search</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onToggleMode(documentMode === 'plain' ? 'agentic' : 'plain')}
          className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-[5px] text-[10px] font-medium cursor-pointer whitespace-nowrap ${
            documentMode === 'agentic'
              ? 'text-purple-700 dark:text-purple-300 font-semibold bg-purple-500/15'
              : 'text-stone-600 dark:text-zinc-400'
          }`}
        >
          {documentMode === 'agentic' ? (
            <Sparkles className="w-4 h-4" />
          ) : (
            <Feather className="w-4 h-4" />
          )}
          <span>{documentMode === 'agentic' ? 'Agentic' : 'Plain'}</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenInspectSlice()}
          className="flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-[5px] text-[10px] font-medium text-amber-700 dark:text-amber-300 cursor-pointer whitespace-nowrap"
        >
          <Cpu className="w-4 h-4" />
          <span>Slice</span>
        </button>

        <button
          type="button"
          onClick={onOpenOptionsModal}
          className="flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-[5px] text-[10px] font-medium text-stone-600 dark:text-zinc-400 cursor-pointer whitespace-nowrap"
        >
          <Sliders className="w-4 h-4" />
          <span>Options</span>
        </button>
      </nav>
    </>
  );
};
