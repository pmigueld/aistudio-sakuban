import React, { useState } from 'react';
import {
  DocumentMode,
  ActiveHighlightStyle,
  CanvasTheme,
  WorkspaceViewMode,
} from '../../types';
import { Button, Input, Kbd } from '../../components/ui';
import { OptionsMenuModal } from './OptionsMenuModal';
import {
  Cpu,
  CheckCircle2,
  PanelLeftClose,
  PanelLeftOpen,
  ArrowRight,
  FolderTree,
  Search,
  Blocks,
} from 'lucide-react';

export interface HeaderProps {
  documentTitle: string;
  documentMode: DocumentMode;
  workspaceView?: WorkspaceViewMode;
  activeFilePath?: string;
  documentCount?: number;
  onChangeWorkspaceView?: (view: WorkspaceViewMode) => void;
  readOnly?: boolean;
  onToggleReadOnly?: () => void;
  canvasTheme: CanvasTheme;
  onChangeCanvasTheme: (theme: CanvasTheme) => void;
  activeHighlightStyle: ActiveHighlightStyle;
  onChangeActiveHighlightStyle: (style: ActiveHighlightStyle) => void;
  onUpdateTitle: (title: string) => void;
  onToggleMode: (mode: DocumentMode) => void;
  onOpenInspectSlice: (scope?: 'active' | 'all') => void;
  onOpenSearch?: () => void;
  onOpenRawMdModal: () => void;
  onExportMarkdown: () => void;
  onResetSample: () => void;
  saveStatus?: 'clean' | 'dirty' | 'saving';
  isSidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  isOptionsOpen?: boolean;
  onOptionsOpenChange?: (open: boolean) => void;
}

export const Header: React.FC<HeaderProps> = ({
  documentTitle,
  documentMode,
  workspaceView = 'document',
  activeFilePath,
  documentCount = 1,
  onChangeWorkspaceView,
  readOnly = false,
  onToggleReadOnly,
  canvasTheme,
  onChangeCanvasTheme,
  activeHighlightStyle,
  onChangeActiveHighlightStyle,
  onUpdateTitle,
  onToggleMode,
  onOpenInspectSlice,
  onOpenSearch,
  onOpenRawMdModal,
  onExportMarkdown,
  onResetSample,
  saveStatus = 'clean',
  isSidebarCollapsed = false,
  onToggleSidebar,
  isOptionsOpen: controlledOptionsOpen,
  onOptionsOpenChange,
}) => {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [tempTitle, setTempTitle] = useState(documentTitle);
  const [internalOptionsOpen, setInternalOptionsOpen] = useState(false);

  const isOptionsOpen =
    controlledOptionsOpen !== undefined ? controlledOptionsOpen : internalOptionsOpen;
  const setIsOptionsOpen = (open: boolean) => {
    if (onOptionsOpenChange) {
      onOptionsOpenChange(open);
    } else {
      setInternalOptionsOpen(open);
    }
  };

  React.useEffect(() => {
    setTempTitle(documentTitle);
  }, [documentTitle]);

  React.useEffect(() => {
    if (readOnly && isEditingTitle) {
      setIsEditingTitle(false);
    }
  }, [readOnly, isEditingTitle]);

  const handleTitleSubmit = () => {
    if (tempTitle.trim()) {
      onUpdateTitle(tempTitle.trim());
    } else {
      setTempTitle(documentTitle);
    }
    setIsEditingTitle(false);
  };

  return (
    <>
      <header className="skeuo-header flex items-center justify-between gap-4 px-3.5 py-2 bg-stone-100/95 dark:bg-zinc-900/95 backdrop-blur-xs border-b border-stone-300/90 dark:border-zinc-800 text-stone-900 dark:text-zinc-100 select-none shrink-0 z-20 transition-colors">
        {/* ZONE 1 (LEFT): Sidebar Toggle + Brand Seal + Active Document / Workspace Title + Save Status */}
        <div className="flex items-center gap-2.5 min-w-0">
          {onToggleSidebar && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleSidebar}
              className="hidden md:inline-flex"
              title={isSidebarCollapsed ? 'Expand Left Sidebar' : 'Collapse Left Sidebar'}
              aria-label={isSidebarCollapsed ? 'Expand Left Sidebar' : 'Collapse Left Sidebar'}
            >
              {isSidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </Button>
          )}

          <div className="flex items-center gap-2 shrink-0">
            <div className="skeuo-seal w-7 h-7 rounded-[5px] bg-amber-500/15 dark:bg-amber-400/15 border border-amber-600/35 flex items-center justify-center font-bold text-amber-800 dark:text-amber-300 font-mono text-sm">
              策
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold tracking-tight text-sm font-sans">Sakuban</span>
              <span className="font-semibold text-xs text-stone-400 dark:text-zinc-500 font-mono">
                策盤
              </span>
            </div>
          </div>

          <span className="text-stone-300 dark:text-zinc-700 shrink-0">|</span>

          {workspaceView === 'project' ? (
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-semibold text-stone-800 dark:text-zinc-200 truncate">
                Project Specifications
              </span>
              <span className="text-[11px] font-mono tabular-nums text-stone-400 dark:text-zinc-500 shrink-0">
                · {documentCount} {documentCount === 1 ? 'file' : 'files'}
              </span>
            </div>
          ) : workspaceView === 'storybook' ? (
            <div className="flex items-center gap-2 min-w-0">
              <Blocks className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="text-xs font-semibold text-stone-800 dark:text-zinc-200 truncate">
                ShadCN UI & Storybook Component Library
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="min-w-0 max-w-[220px] sm:max-w-[340px] lg:max-w-[460px]">
                {isEditingTitle && !readOnly ? (
                  <Input
                    variant="recessed"
                    value={tempTitle}
                    onChange={(e) => setTempTitle(e.target.value)}
                    onBlur={handleTitleSubmit}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleTitleSubmit();
                      if (e.key === 'Escape') {
                        setTempTitle(documentTitle);
                        setIsEditingTitle(false);
                      }
                    }}
                    autoFocus
                    className="h-6 px-2 py-0.5 text-xs font-semibold border-amber-500"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (!readOnly) setIsEditingTitle(true);
                    }}
                    disabled={readOnly}
                    className={`text-xs font-semibold text-stone-800 dark:text-zinc-200 truncate text-left block w-full ${
                      readOnly
                        ? 'cursor-default'
                        : 'hover:text-stone-950 dark:hover:text-white hover:underline decoration-stone-300 dark:decoration-zinc-700 cursor-pointer'
                    }`}
                    title={readOnly ? documentTitle : 'Click to rename active specification'}
                  >
                    {documentTitle}
                  </button>
                )}
              </div>

              {/* Subtle Autosave Status Indicator */}
              <div className="hidden sm:flex items-center gap-1 text-[11px] font-mono text-stone-400 dark:text-zinc-500 shrink-0">
                <span>·</span>
                {saveStatus === 'saving' ? (
                  <span className="text-amber-600 dark:text-amber-400">saving...</span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-stone-400 dark:text-zinc-500">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-500" />
                    <span>saved</span>
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ZONE 2 (CENTER): Quiet Contextual File Path Indicator */}
        <div className="hidden lg:flex items-center justify-center min-w-0">
          {activeFilePath && (
            <button
              type="button"
              onClick={() =>
                onChangeWorkspaceView?.(workspaceView === 'project' ? 'document' : 'project')
              }
              className="inline-flex items-center gap-1.5 text-[11px] font-mono text-stone-500 dark:text-zinc-400 hover:text-stone-800 dark:hover:text-zinc-200 transition-colors cursor-pointer truncate max-w-[320px]"
              title={
                workspaceView === 'project'
                  ? `Open /${activeFilePath} in Outliner`
                  : `Locate /${activeFilePath} in Project Files`
              }
            >
              <FolderTree className="w-3 h-3 text-amber-600/80 dark:text-amber-400/80 shrink-0" />
              <span className="truncate">/{activeFilePath}</span>
            </button>
          )}
        </div>

        {/* ZONE 3 (RIGHT): Search Trigger + Primary Contextual Action */}
        <div className="flex items-center gap-2 shrink-0">
          {onOpenSearch && (
            <Button
              variant="recessed"
              size="sm"
              onClick={onOpenSearch}
              title="Search & Jump to Section (⌘K / Ctrl+K)"
              aria-label="Search & Jump to Section"
            >
              <Search className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="hidden sm:inline text-stone-600 dark:text-zinc-300">Search...</span>
              <Kbd variant="subtle" className="hidden md:inline-flex">
                ⌘K
              </Kbd>
            </Button>
          )}

          {workspaceView !== 'document' && onChangeWorkspaceView ? (
            <Button
              variant="default"
              size="sm"
              onClick={() => onChangeWorkspaceView('document')}
              title="Open the active specification in the 2D Miller-column outliner"
            >
              <span>Open Active Spec</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          ) : (
            <Button
              variant="default"
              size="sm"
              onClick={() => onOpenInspectSlice()}
              title="Open Context Slice Workspace (Live Agent Thread, Git Commits, Code Diffs & Compiled XML/MD)"
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>{documentMode === 'agentic' ? 'Slice Agent & Diffs' : 'Context Slice'}</span>
            </Button>
          )}
        </div>
      </header>

      {/* Options Menu Modal Dialog */}
      <OptionsMenuModal
        isOpen={isOptionsOpen}
        onClose={() => setIsOptionsOpen(false)}
        readOnly={readOnly}
        onToggleReadOnly={onToggleReadOnly}
        canvasTheme={canvasTheme}
        onChangeCanvasTheme={onChangeCanvasTheme}
        activeHighlightStyle={activeHighlightStyle}
        onChangeActiveHighlightStyle={onChangeActiveHighlightStyle}
        documentMode={documentMode}
        onToggleMode={onToggleMode}
        onOpenInspectSlice={onOpenInspectSlice}
        onOpenRawMdModal={onOpenRawMdModal}
        onExportMarkdown={onExportMarkdown}
        onResetSample={onResetSample}
        onOpenStorybook={() => {
          onChangeWorkspaceView?.('storybook');
          setIsOptionsOpen(false);
        }}
      />
    </>
  );
};
