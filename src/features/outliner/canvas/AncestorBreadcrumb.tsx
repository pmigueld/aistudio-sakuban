import React from 'react';
import {
  CardNode,
  ActiveHighlightStyle,
  DocumentMode,
  DOC_ROOT_ID,
  SliceAgentSession,
  SliceInspectorTab,
} from '../../../types';
import { Badge, Button } from '../../../components/ui';
import { HIGHLIGHT_STYLES } from '../card/highlightStyles';
import { getActiveLineage } from '../../../machines/workspaceMachine';
import { calculateBranchTokens, compileCardContextSlice } from '../../../lib/contextCompiler';
import {
  computeSliceSessionSummary,
  getWorktreeBranchName,
} from '../../../lib/sliceSessionEngine';
import {
  ChevronRight,
  Cpu,
  Layers,
  GitBranch,
  GitCommit,
  MessageSquareCode,
  Link2,
  FolderTree,
  Folder,
  Undo2,
  Redo2,
  Focus,
} from 'lucide-react';

export interface BreadcrumbFolderSegment {
  id: string;
  name: string;
}

export interface AncestorBreadcrumbProps {
  activeCardId: string;
  documentTitle?: string;
  documentMode?: DocumentMode;
  readOnly?: boolean;
  focusBranchOnly?: boolean;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onToggleFocusBranchOnly?: () => void;
  cards: Record<string, CardNode>;
  sliceSessions?: Record<string, SliceAgentSession>;
  projectFolderSegments?: BreadcrumbFolderSegment[];
  onNavigateToProjectNode?: (nodeId?: string) => void;
  onSelectCard: (id: string) => void;
  onOpenSliceWorkspace?: (tab?: SliceInspectorTab) => void;
  activeHighlightStyle?: ActiveHighlightStyle;
}

export const AncestorBreadcrumb: React.FC<AncestorBreadcrumbProps> = ({
  activeCardId,
  documentTitle = 'Document',
  documentMode = 'plain',
  readOnly = false,
  focusBranchOnly = false,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onToggleFocusBranchOnly,
  cards,
  sliceSessions,
  projectFolderSegments = [],
  onNavigateToProjectNode,
  onSelectCard,
  onOpenSliceWorkspace,
  activeHighlightStyle = 'blue',
}) => {
  const isPlainMode = documentMode === 'plain';

  const activeLineage = React.useMemo(() => {
    return getActiveLineage(activeCardId, cards);
  }, [activeCardId, cards]);

  const branchTokens = React.useMemo(() => {
    return calculateBranchTokens(activeCardId, cards);
  }, [activeCardId, cards]);

  const activeSliceCompiled = React.useMemo(() => {
    if (activeCardId === DOC_ROOT_ID) return null;
    return compileCardContextSlice(activeCardId, cards);
  }, [activeCardId, cards]);

  const activeSliceSummary = React.useMemo(() => {
    const session = sliceSessions?.[activeCardId];
    return computeSliceSessionSummary(session);
  }, [activeCardId, sliceSessions]);

  const documentTotalAgentTokens = React.useMemo(() => {
    if (!sliceSessions) return 0;
    let sum = 0;
    for (const sess of Object.values(sliceSessions)) {
      const s = computeSliceSessionSummary(sess);
      if (s) sum += s.totalTokensUsed;
    }
    return sum;
  }, [sliceSessions]);

  if (readOnly) {
    return null;
  }

  const lineageNodes = activeLineage.map((id) => cards[id]).filter(Boolean);
  const isDocRootActive = activeCardId === DOC_ROOT_ID || lineageNodes.length === 0;
  const highlightBreadcrumbClass = (HIGHLIGHT_STYLES[activeHighlightStyle] || HIGHLIGHT_STYLES.blue)
    .breadcrumbActive;
  const worktreeBranch = activeSliceSummary?.worktreeBranch || getWorktreeBranchName(activeCardId);
  const explicitLinksCount = activeSliceCompiled?.explicitLinks.length || 0;
  const actualTokensUsed = activeSliceSummary?.totalTokensUsed
    ? activeSliceSummary.totalTokensUsed
    : isDocRootActive && documentTotalAgentTokens > 0
      ? documentTotalAgentTokens
      : 0;

  return (
    <div className="ancestor-breadcrumb skeuo-breadcrumb-bar flex items-center justify-between gap-3 px-4 py-1.5 bg-stone-200/80 dark:bg-zinc-900 border-b border-stone-300/80 dark:border-zinc-800 text-xs overflow-x-auto whitespace-nowrap select-none custom-horizontal-scroll">
      {/* Left: Project Folder Path + Context Slice Lineage Path */}
      <div className="flex items-center gap-1 min-w-0">
        {onNavigateToProjectNode ? (
          <>
            <button
              type="button"
              onClick={() => onNavigateToProjectNode()}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] font-mono text-[11px] text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 hover:bg-stone-300/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
              title="Return to Top-Level Miller-Column Project Overview"
            >
              <FolderTree className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>Project</span>
            </button>

            {projectFolderSegments.map((folder) => (
              <React.Fragment key={folder.id}>
                <ChevronRight className="w-3 h-3 text-stone-400 dark:text-zinc-600 shrink-0" />
                <button
                  type="button"
                  onClick={() => onNavigateToProjectNode(folder.id)}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] font-mono text-[11px] text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 hover:bg-stone-300/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
                  title={`Open folder "${folder.name}" in Miller-Column Project Explorer`}
                >
                  <Folder className="w-3 h-3 text-stone-400 dark:text-zinc-500" />
                  <span>{folder.name}</span>
                </button>
              </React.Fragment>
            ))}

            <ChevronRight className="w-3 h-3 text-stone-400 dark:text-zinc-600 shrink-0" />
          </>
        ) : (
          <Layers className="w-3.5 h-3.5 text-stone-500 dark:text-zinc-400 shrink-0 mr-1" />
        )}

        {!isPlainMode && (
          <span className="text-[10px] font-mono uppercase tracking-wider font-semibold text-purple-700 dark:text-purple-400 mr-1">
            Slice:
          </span>
        )}

        {/* Root Card (Document Root) */}
        <button
          type="button"
          onClick={() => onSelectCard(DOC_ROOT_ID)}
          className={`truncate max-w-[160px] md:max-w-[220px] px-2 py-0.5 rounded-[4px] text-left transition-all cursor-pointer ${
            isDocRootActive
              ? `${highlightBreadcrumbClass} skeuo-btn`
              : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200 hover:bg-stone-300/60 dark:hover:bg-zinc-800'
          }`}
          title={`Document Root: ${documentTitle} (Select entire document slice)`}
        >
          {isPlainMode ? (
            <span>{documentTitle}</span>
          ) : (
            <>
              <span className="font-mono text-[10px] opacity-60 mr-1">DOC.</span>
              <span>{documentTitle}</span>
            </>
          )}
        </button>

        {lineageNodes.map((node, index) => {
          const isLast = index === lineageNodes.length - 1;
          return (
            <React.Fragment key={node.id}>
              <ChevronRight className="w-3 h-3 text-stone-400 dark:text-zinc-600 shrink-0" />
              <button
                type="button"
                onClick={() => onSelectCard(node.id)}
                className={`truncate max-w-[140px] md:max-w-[200px] px-2 py-0.5 rounded-[4px] text-left transition-all cursor-pointer ${
                  isLast
                    ? `${highlightBreadcrumbClass} skeuo-btn`
                    : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200 hover:bg-stone-300/60 dark:hover:bg-zinc-800'
                }`}
                title={`Level ${index + 1}: ${node.title} (#${node.id})`}
              >
                {isPlainMode ? (
                  <span>{node.title}</span>
                ) : (
                  <>
                    <span className="font-mono text-[10px] opacity-60 mr-1">{index + 1}.</span>
                    <span>{node.title}</span>
                  </>
                )}
              </button>
            </React.Fragment>
          );
        })}

        {!isPlainMode && explicitLinksCount > 0 && (
          <Badge
            variant="sky"
            className="ml-1.5"
            title={`${explicitLinksCount} explicit [[#card-id]] reference(s) compiled into this Context Slice`}
          >
            <Link2 className="w-2.5 h-2.5" />
            <span>
              +{explicitLinksCount} ref{explicitLinksCount > 1 ? 's' : ''}
            </span>
          </Badge>
        )}
      </div>

      {/* Right: Undo/Redo, Zen Branch Focus Toggle, and Slice Worktree Controls */}
      <div className="flex items-center gap-1.5 shrink-0 ml-4 font-mono text-[11px] text-stone-600 dark:text-zinc-400">
        {(onUndo || onRedo) && (
          <div className="flex items-center gap-0.5 bg-stone-100/80 dark:bg-zinc-800/80 border border-stone-300/80 dark:border-zinc-700/80 rounded-[4px] p-0.5">
            {onUndo && (
              <button
                type="button"
                disabled={!canUndo}
                onClick={onUndo}
                className="p-1 rounded-[3px] text-stone-600 dark:text-zinc-300 hover:bg-stone-200/80 dark:hover:bg-zinc-700 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
                title="Undo last tree edit (⌘Z / Ctrl+Z)"
                aria-label="Undo"
              >
                <Undo2 className="w-3 h-3" />
              </button>
            )}
            {onRedo && (
              <button
                type="button"
                disabled={!canRedo}
                onClick={onRedo}
                className="p-1 rounded-[3px] text-stone-600 dark:text-zinc-300 hover:bg-stone-200/80 dark:hover:bg-zinc-700 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
                title="Redo tree edit (⌘⇧Z / Ctrl+Y)"
                aria-label="Redo"
              >
                <Redo2 className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {onToggleFocusBranchOnly && (
          <Button
            variant={focusBranchOnly ? 'default' : 'recessed'}
            size="xs"
            onClick={onToggleFocusBranchOnly}
            className="font-mono h-6"
            title={
              focusBranchOnly
                ? 'Branch Focus Active: Only children of the active ancestor lineage are shown. Click or press Z to show Full Tree.'
                : 'Full Tree Active: All cards at every depth are visible. Click or press Z to isolate the active branch.'
            }
          >
            <Focus className="w-3 h-3" />
            <span className="hidden sm:inline">
              {focusBranchOnly ? 'Branch Focus' : 'Full Tree'}
            </span>
          </Button>
        )}

        {!isPlainMode && (
          <>
            {/* Worktree Branch Badge */}
            <Button
              variant="recessed"
              size="xs"
              onClick={() => onOpenSliceWorkspace?.('agent')}
              className="hidden md:inline-flex font-mono h-6"
              title={`Isolated Git Worktree for this Context Slice: ${worktreeBranch}`}
            >
              <GitBranch className="w-3 h-3 text-purple-600 dark:text-purple-400" />
              <span className="text-stone-700 dark:text-zinc-300 font-semibold">{worktreeBranch}</span>
            </Button>

            {/* Commit & Diff Stats if active session exists */}
            {activeSliceSummary && activeSliceSummary.commitCount > 0 && (
              <Button
                variant="recessed"
                size="xs"
                onClick={() => onOpenSliceWorkspace?.('diffs')}
                className="font-mono tabular-nums h-6"
                title="Inspect Context Slice Git Commits & Unified Code Diffs"
              >
                <GitCommit className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                <span>{activeSliceSummary.commitCount}c</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                  +{activeSliceSummary.insertions}
                </span>
                <span className="text-rose-600 dark:text-rose-400 font-semibold">
                  -{activeSliceSummary.deletions}
                </span>
              </Button>
            )}

            {/* Actual Agent Token Usage or Context Token Footprint */}
            {actualTokensUsed > 0 ? (
              <Badge
                variant="purple"
                className="tabular-nums py-0.5 px-2"
                title={
                  activeSliceSummary
                    ? `Actual tokens used in Slice Agent session: ${activeSliceSummary.promptTokensUsed.toLocaleString()} prompt + ${activeSliceSummary.completionTokensUsed.toLocaleString()} output (${activeSliceSummary.totalTokensUsed.toLocaleString()} total)`
                    : `Total actual tokens used across all active Slice Agent sessions in this document: ${actualTokensUsed.toLocaleString()}`
                }
              >
                <Cpu className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                <span>{actualTokensUsed.toLocaleString()} tkn used</span>
              </Badge>
            ) : (
              <Badge
                variant="secondary"
                className="tabular-nums py-0.5 px-2"
                title={
                  isDocRootActive
                    ? 'Context token count for entire document slice'
                    : 'Context token count for active Context Slice (Ancestors + Target + Linked Refs)'
                }
              >
                <Cpu className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                <span>{branchTokens.toLocaleString()} tkn</span>
              </Badge>
            )}

            {/* Direct Launch Slice Agent Button */}
            {onOpenSliceWorkspace && (
              <Button
                variant="agentic"
                size="xs"
                onClick={() => onOpenSliceWorkspace('agent')}
                title="Open Live Slice Agent Thread, Git Commits & Code Diffs for this Context Slice"
              >
                <MessageSquareCode className="w-3 h-3" />
                <span>
                  {activeSliceSummary
                    ? `Slice Agent (${activeSliceSummary.messageCount})`
                    : 'Connect Slice Agent'}
                </span>
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
};
