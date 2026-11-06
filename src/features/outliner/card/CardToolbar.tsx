import React, { useState } from 'react';
import { CardRole, CardStatus, DocumentMode, SliceInspectorTab } from '../../../types';
import { SliceSessionSummary } from '../../../lib/sliceSessionEngine';
import {
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Trash2,
  GitBranch,
  GitCommit,
  MessageSquareCode,
  Sparkles,
  Link2,
  Layers,
} from 'lucide-react';

export interface CardToolbarProps {
  status: CardStatus;
  role?: CardRole;
  documentMode: DocumentMode;
  isDocRoot?: boolean;
  isActive?: boolean;
  isAncestor?: boolean;
  isLinkedInActiveSlice?: boolean;
  hierarchicalNumber?: string;
  charLength: number;
  tokenEstimate: number;
  childCount: number;
  sliceSummary?: SliceSessionSummary | null;
  descendantSliceCount?: number;
  onUpdateStatus: (status: CardStatus) => void;
  onUpdateRole: (role: CardRole) => void;
  onMoveOrder: (direction: 'up' | 'down') => void;
  onIndent?: () => void;
  onOutdent?: () => void;
  onDelete: () => void;
  onAddSibling?: () => void;
  onAddChild?: () => void;
  onOpenDecompose?: () => void;
  onOpenSliceWorkspace?: (tab?: SliceInspectorTab) => void;
}

const SLICE_STATUS_BADGE: Record<
  string,
  { label: string; bg: string; text: string; dot: string }
> = {
  idle: {
    label: 'Idle',
    bg: 'bg-stone-100 dark:bg-zinc-800',
    text: 'text-stone-600 dark:text-zinc-400',
    dot: 'bg-stone-400',
  },
  running: {
    label: 'Running',
    bg: 'bg-amber-100/90 dark:bg-amber-950/80',
    text: 'text-amber-800 dark:text-amber-300',
    dot: 'bg-amber-500 animate-pulse',
  },
  in_review: {
    label: 'In Review',
    bg: 'bg-purple-100/90 dark:bg-purple-950/80',
    text: 'text-purple-800 dark:text-purple-300',
    dot: 'bg-purple-500',
  },
  merged: {
    label: 'Merged',
    bg: 'bg-emerald-100/90 dark:bg-emerald-950/80',
    text: 'text-emerald-800 dark:text-emerald-300',
    dot: 'bg-emerald-500',
  },
  blocked: {
    label: 'Blocked',
    bg: 'bg-rose-100/90 dark:bg-rose-950/80',
    text: 'text-rose-800 dark:text-rose-300',
    dot: 'bg-rose-500',
  },
};

export const CardToolbar: React.FC<CardToolbarProps> = ({
  documentMode,
  isDocRoot = false,
  isActive = false,
  isAncestor = false,
  isLinkedInActiveSlice = false,
  hierarchicalNumber,
  charLength,
  tokenEstimate,
  childCount,
  sliceSummary,
  descendantSliceCount = 0,
  onMoveOrder,
  onIndent,
  onOutdent,
  onDelete,
  onOpenSliceWorkspace,
}) => {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const isPlainMode = documentMode === 'plain';

  if (isDocRoot) {
    if (isPlainMode) return null;
    const hasRootTokensUsed = Boolean(sliceSummary && sliceSummary.totalTokensUsed > 0);
    return (
      <div className="flex items-center justify-between gap-1.5 mb-2 pb-1.5 border-b border-stone-200/70 dark:border-zinc-800/80 select-none">
        <div className="flex items-center gap-1.5">
          <span className="skeuo-recessed font-mono text-[10px] font-semibold text-amber-800 dark:text-amber-400 bg-amber-100/75 dark:bg-amber-950/70 px-1.5 py-0.5 rounded-[3px]">
            DOC ROOT
          </span>
          {isActive && (
            <span className="font-mono text-[10px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-100/70 dark:bg-purple-950/60 px-1.5 py-0.5 rounded-[3px]">
              Full-Tree Slice
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {onOpenSliceWorkspace && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenSliceWorkspace('agent');
              }}
              className="skeuo-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10px] font-semibold text-purple-800 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 hover:bg-purple-100 transition-colors cursor-pointer"
              title="Open Full-Document Slice Agent & Worktree"
            >
              <MessageSquareCode className="w-3 h-3" />
              <span>Slice Agent</span>
            </button>
          )}
          {hasRootTokensUsed && sliceSummary ? (
            <span
              className="skeuo-recessed text-[10px] font-mono font-semibold tabular-nums bg-purple-100/80 dark:bg-purple-950/70 px-1.5 py-0.5 rounded-[3px] text-purple-800 dark:text-purple-300"
              title={`Actual agent tokens used: ${sliceSummary.totalTokensUsed.toLocaleString()} (${sliceSummary.promptTokensUsed.toLocaleString()} prompt + ${sliceSummary.completionTokensUsed.toLocaleString()} output)`}
            >
              {sliceSummary.totalTokensUsed.toLocaleString()} tkn used
            </span>
          ) : (
            <span
              className="skeuo-recessed text-[10px] font-mono tabular-nums bg-stone-100/90 dark:bg-zinc-800/80 px-1.5 py-0.5 rounded-[3px] text-stone-500 dark:text-zinc-400"
              title={`${charLength} chars (${tokenEstimate} context tokens across document)`}
            >
              {tokenEstimate} tkn
            </span>
          )}
        </div>
      </div>
    );
  }

  // Floating hover tools in Plain Outliner Mode (also shows a subtle Delta badge if a slice session is attached)
  if (isPlainMode) {
    return (
      <>
        {sliceSummary && (
          <div className="flex items-center justify-between gap-1.5 mb-1.5 select-none">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenSliceWorkspace?.('agent');
              }}
              className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-[3px] text-[10px] font-mono bg-stone-100/90 dark:bg-zinc-800/80 text-stone-600 dark:text-zinc-300 hover:text-amber-700 dark:hover:text-amber-300 border border-stone-200/80 dark:border-zinc-700/80 transition-colors cursor-pointer"
              title={`Context Slice Worktree: ${sliceSummary.worktreeBranch} (${sliceSummary.commitCount} commits, ${sliceSummary.totalTokensUsed.toLocaleString()} tokens used)`}
            >
              <GitBranch className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
              <span className="truncate max-w-[130px]">{sliceSummary.worktreeBranch.replace('delta/slice-', '⎇ ')}</span>
              {sliceSummary.totalTokensUsed > 0 && (
                <span className="text-purple-700 dark:text-purple-300 font-semibold tabular-nums">
                  {sliceSummary.totalTokensUsed.toLocaleString()} tkn
                </span>
              )}
              {sliceSummary.commitCount > 0 && (
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                  +{sliceSummary.insertions} -{sliceSummary.deletions}
                </span>
              )}
            </button>
          </div>
        )}

        <div
          className={`absolute top-2 right-2 flex items-center gap-1 transition-opacity z-20 ${
            confirmingDelete ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          {!confirmingDelete && (
            <div className="flex items-center gap-0.5 bg-white/90 dark:bg-zinc-800/90 border border-stone-200/90 dark:border-zinc-700/90 rounded-[4px] p-0.5 shadow-2xs">
              {onOutdent && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOutdent();
                  }}
                  className="p-1 text-stone-500 hover:text-stone-800 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-stone-100 dark:hover:bg-zinc-700/80 rounded-[3px] transition-colors cursor-pointer"
                  title="Promote / Outdent to Parent Column (Alt+Left)"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              )}
              {onIndent && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onIndent();
                  }}
                  className="p-1 text-stone-500 hover:text-stone-800 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-stone-100 dark:hover:bg-zinc-700/80 rounded-[3px] transition-colors cursor-pointer"
                  title="Demote / Indent under Preceding Sibling (Alt+Right)"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveOrder('up');
                }}
                className="p-1 text-stone-500 hover:text-stone-800 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-stone-100 dark:hover:bg-zinc-700/80 rounded-[3px] transition-colors cursor-pointer"
                title="Move Up (Alt+Up)"
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveOrder('down');
                }}
                className="p-1 text-stone-500 hover:text-stone-800 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-stone-100 dark:hover:bg-zinc-700/80 rounded-[3px] transition-colors cursor-pointer"
                title="Move Down (Alt+Down)"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setConfirmingDelete(true);
                }}
                className="p-1 text-stone-500 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400 hover:bg-stone-100 dark:hover:bg-zinc-700/80 rounded-[3px] transition-colors cursor-pointer"
                title="Delete Card"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {confirmingDelete && (
            <div
              className="skeuo-popover flex items-center gap-1.5 bg-white dark:bg-zinc-900 border border-rose-300 dark:border-rose-700/80 text-rose-700 dark:text-rose-300 px-2 py-1 rounded-[4px] shadow-lg z-30"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="font-semibold text-[10px] whitespace-nowrap">
                {childCount > 0 ? `Delete +${childCount} sub?` : 'Delete card?'}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setConfirmingDelete(false);
                  onDelete();
                }}
                className="px-2 py-0.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-[3px] text-[10px] transition-colors cursor-pointer"
                title="Confirm Delete"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setConfirmingDelete(false);
                }}
                className="px-1.5 py-0.5 hover:bg-stone-100 dark:hover:bg-zinc-800 rounded-[3px] text-[10px] text-stone-500 cursor-pointer"
                title="Cancel"
              >
                ✕
              </button>
            </div>
          )}
        </div>
      </>
    );
  }

  // Agentic Architecture Mode: Context-Slice-Centric Header Rule (No per-card status/role dropdown clutter)
  const sliceStatusBadge = sliceSummary
    ? SLICE_STATUS_BADGE[sliceSummary.status] || SLICE_STATUS_BADGE.idle
    : null;

  return (
    <div className="flex flex-col gap-1.5 mb-2 pb-1.5 border-b border-stone-200/70 dark:border-zinc-800/80 select-none">
      <div className="flex items-center justify-between gap-1">
        {/* Left: Section Number + Context Slice Participation Role */}
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          {hierarchicalNumber && (
            <span className="skeuo-recessed font-mono text-[10px] font-semibold text-stone-500 dark:text-zinc-400 bg-stone-100/90 dark:bg-zinc-800/80 px-1.5 py-0.5 rounded-[3px] tabular-nums">
              {hierarchicalNumber}
            </span>
          )}

          {isActive && (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] text-[10px] font-mono font-semibold bg-purple-100/90 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300 border border-purple-300/60 dark:border-purple-800/70"
              title="This card is the target head of the active Context Slice"
            >
              <Sparkles className="w-2.5 h-2.5" />
              <span>Target Slice</span>
            </span>
          )}

          {!isActive && isAncestor && (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] text-[10px] font-mono font-medium bg-amber-100/70 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
              title="Included automatically in the active Context Slice as an upstream ancestor constraint"
            >
              <Layers className="w-2.5 h-2.5" />
              <span>Slice Ancestor</span>
            </span>
          )}

          {!isActive && !isAncestor && isLinkedInActiveSlice && (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] text-[10px] font-mono font-medium bg-sky-100/80 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300"
              title="Pulled into the active Context Slice via explicit [[#card-id]] reference"
            >
              <Link2 className="w-2.5 h-2.5" />
              <span>Linked in Slice</span>
            </span>
          )}

          {!sliceSummary && descendantSliceCount > 0 && (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] text-[10px] font-mono text-stone-500 dark:text-zinc-400 bg-stone-100/80 dark:bg-zinc-800/70"
              title={`${descendantSliceCount} child slice(s) in this branch have active agent sessions`}
            >
              <GitBranch className="w-2.5 h-2.5 text-purple-500" />
              <span>{descendantSliceCount} sub-slice{descendantSliceCount > 1 ? 's' : ''}</span>
            </span>
          )}
        </div>

        {/* Right: Launch/Open Slice Agent + Token Stamp + Reorder & Delete */}
        <div className="flex items-center gap-1 shrink-0 text-stone-400 dark:text-zinc-500">
          {isActive && onOpenSliceWorkspace && !sliceSummary && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenSliceWorkspace('agent');
              }}
              className="skeuo-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 dark:hover:bg-purple-900/60 transition-all cursor-pointer border border-purple-200 dark:border-purple-800"
              title="Connect this Context Slice directly to an Agent Thread & Worktree"
            >
              <MessageSquareCode className="w-3 h-3" />
              <span>Slice Agent</span>
            </button>
          )}

          {sliceSummary && sliceSummary.totalTokensUsed > 0 ? (
            <span
              className="skeuo-recessed text-[10px] font-mono font-semibold tabular-nums bg-purple-100/85 dark:bg-purple-950/75 px-1.5 py-0.5 rounded-[3px] text-purple-800 dark:text-purple-300 border border-purple-200/70 dark:border-purple-800/70"
              title={`Actual agent tokens used: ${sliceSummary.totalTokensUsed.toLocaleString()} (${sliceSummary.promptTokensUsed.toLocaleString()} prompt + ${sliceSummary.completionTokensUsed.toLocaleString()} output)`}
            >
              {sliceSummary.totalTokensUsed.toLocaleString()} tkn used
            </span>
          ) : (
            <span
              className="skeuo-recessed text-[10px] font-mono tabular-nums bg-stone-100/90 dark:bg-zinc-800/80 px-1.5 py-0.5 rounded-[3px] text-stone-500 dark:text-zinc-400"
              title={`${charLength} chars (${tokenEstimate} context tokens)`}
            >
              {tokenEstimate} tkn
            </span>
          )}

          {onOutdent && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOutdent();
              }}
              className="p-0.5 text-stone-400 hover:text-stone-700 dark:hover:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 rounded-[3px] transition-colors cursor-pointer"
              title="Promote / Outdent to Parent Column (Alt+Left)"
            >
              <ChevronLeft className="w-3 h-3" />
            </button>
          )}
          {onIndent && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onIndent();
              }}
              className="p-0.5 text-stone-400 hover:text-stone-700 dark:hover:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 rounded-[3px] transition-colors cursor-pointer"
              title="Demote / Indent under Preceding Sibling (Alt+Right)"
            >
              <ChevronRight className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMoveOrder('up');
            }}
            className="p-0.5 text-stone-400 hover:text-stone-700 dark:hover:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 rounded-[3px] transition-colors cursor-pointer"
            title="Move Up (Alt+Up)"
          >
            <ChevronUp className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMoveOrder('down');
            }}
            className="p-0.5 text-stone-400 hover:text-stone-700 dark:hover:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 rounded-[3px] transition-colors cursor-pointer"
            title="Move Down (Alt+Down)"
          >
            <ChevronDown className="w-3 h-3" />
          </button>

          {confirmingDelete ? (
            <div
              className="skeuo-popover flex items-center gap-1 bg-white dark:bg-zinc-900 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 px-1.5 py-0.5 rounded-[4px] shadow-md z-30"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="font-medium text-[10px] whitespace-nowrap">
                {childCount > 0 ? `Delete +${childCount}?` : 'Delete?'}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setConfirmingDelete(false);
                  onDelete();
                }}
                className="px-1.5 py-0.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-[3px] text-[10px] transition-colors cursor-pointer"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setConfirmingDelete(false);
                }}
                className="px-1 py-0.5 hover:bg-stone-100 dark:hover:bg-zinc-800 rounded-[3px] text-[10px] text-stone-500 cursor-pointer"
              >
                ✕
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setConfirmingDelete(true);
              }}
              className="p-0.5 text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-stone-100 dark:hover:bg-zinc-800 rounded-[3px] transition-colors cursor-pointer"
              title="Delete Card"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Delta Slice Worktree & Commit Strip (Only rendered on cards that anchor a Context Slice Session) */}
      {sliceSummary && sliceStatusBadge && (
        <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-stone-200/50 dark:border-zinc-800/60">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenSliceWorkspace?.('agent');
            }}
            className="skeuo-btn flex items-center gap-1.5 px-2 py-0.5 rounded-[3px] text-[10px] font-mono bg-stone-100/90 dark:bg-zinc-800/90 text-stone-700 dark:text-zinc-200 border border-stone-300/70 dark:border-zinc-700/80 hover:border-purple-400 dark:hover:border-purple-600 transition-all cursor-pointer min-w-0"
            title={`Open Slice Agent Thread & Worktree (${sliceSummary.worktreeBranch})`}
          >
            <GitBranch className="w-3 h-3 text-purple-600 dark:text-purple-400 shrink-0" />
            <span className="truncate font-semibold">{sliceSummary.worktreeBranch.replace('delta/slice-', '')}</span>
            <span className={`inline-flex items-center gap-1 px-1 py-0.2 rounded text-[9px] font-sans font-semibold ${sliceStatusBadge.bg} ${sliceStatusBadge.text}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${sliceStatusBadge.dot}`} />
              {sliceStatusBadge.label}
            </span>
          </button>

          <div className="flex items-center gap-1 shrink-0 font-mono text-[10px]">
            {sliceSummary.commitCount > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenSliceWorkspace?.('diffs');
                }}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] bg-stone-100 dark:bg-zinc-800/80 hover:bg-stone-200/80 dark:hover:bg-zinc-700/80 text-stone-600 dark:text-zinc-300 transition-colors cursor-pointer"
                title={`Inspect ${sliceSummary.filesChangedCount} changed file(s) across ${sliceSummary.commitCount} commit(s)`}
              >
                <GitCommit className="w-2.5 h-2.5 text-stone-500" />
                <span>{sliceSummary.commitCount}</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                  +{sliceSummary.insertions}
                </span>
                <span className="text-rose-600 dark:text-rose-400 font-semibold">
                  -{sliceSummary.deletions}
                </span>
              </button>
            )}

            {sliceSummary.pendingMutationsCount > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenSliceWorkspace?.('agent');
                }}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] bg-amber-100/90 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 font-sans font-semibold text-[9px] cursor-pointer"
                title={`${sliceSummary.pendingMutationsCount} proposed Sakuban spec update(s) ready to apply`}
              >
                <span>+{sliceSummary.pendingMutationsCount} spec</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
