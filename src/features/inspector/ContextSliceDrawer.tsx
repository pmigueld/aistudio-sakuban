import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  DocumentState,
  DOC_ROOT_ID,
  GeminiModelId,
  SliceActionPreset,
  SliceAgentRole,
  SliceAgentSession,
  SliceInspectorTab,
  SliceSessionStatus,
  SliceAgentMessage,
} from '../../types';
import {
  compileCardContextSlice,
  compileFullDocumentContextSlice,
} from '../../lib/contextCompiler';
import { treeToMarkdown } from '../../lib/markdownEngine';
import {
  getOrCreateSliceSession,
  computeSliceSessionSummary,
  dispatchSliceAgentTurn,
  GEMINI_MODEL_OPTIONS,
  SLICE_AGENT_ROLE_OPTIONS,
  formatModelDisplayName,
} from '../../lib/sliceSessionEngine';
import {
  X,
  Copy,
  Check,
  FileCode,
  FileText,
  Layers,
  Sparkles,
  Link as LinkIcon,
  Cpu,
  Globe,
  Target,
  GitBranch,
  GitCommit,
  GitMerge,
  MessageSquareCode,
  FileDiff,
  History,
  Send,
  PlusCircle,
  CheckCircle2,
  AlertCircle,
  Terminal,
  ArrowRight,
  Loader2,
  CornerDownRight,
} from 'lucide-react';

export type ContextSliceScope = 'active' | 'all';

export interface ContextSliceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeCardId: string;
  doc: DocumentState;
  initialTab?: SliceInspectorTab;
  initialScope?: ContextSliceScope;
  onTabChange?: (tab: SliceInspectorTab) => void;
  onScopeChange?: (scope: ContextSliceScope) => void;
  onSelectCard?: (cardId: string) => void;
  onUpsertSliceSession?: (sliceCardId: string, session: SliceAgentSession) => void;
  onApplySliceMutation?: (sliceCardId: string, messageId: string, mutationId: string) => void;
  onApplyAllSliceMutations?: (sliceCardId: string, messageId: string) => void;
  onReviewSliceDiff?: (
    sliceCardId: string,
    messageId: string,
    diffId: string,
    reviewState: 'pending' | 'approved' | 'changes_requested'
  ) => void;
  onUpdateSliceStatus?: (sliceCardId: string, status: SliceSessionStatus) => void;
}

export const ContextSliceDrawer: React.FC<ContextSliceDrawerProps> = ({
  isOpen,
  onClose,
  activeCardId,
  doc,
  initialTab = 'agent',
  initialScope = 'active',
  onTabChange,
  onScopeChange,
  onSelectCard,
  onUpsertSliceSession,
  onApplySliceMutation,
  onApplyAllSliceMutations,
  onReviewSliceDiff,
  onUpdateSliceStatus,
}) => {
  const [activeTab, setActiveTab] = useState<SliceInspectorTab>(initialTab);
  const [payloadFormat, setPayloadFormat] = useState<'xml' | 'markdown' | 'raw'>(
    initialTab === 'markdown' ? 'markdown' : initialTab === 'raw' ? 'raw' : 'xml'
  );
  const [sliceScope, setSliceScope] = useState<ContextSliceScope>(initialScope);
  const [copied, setCopied] = useState(false);
  const [promptInput, setPromptInput] = useState('');
  const [isDispatching, setIsDispatching] = useState(false);
  const [selectedDiffFile, setSelectedDiffFile] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<GeminiModelId>('deepseek-flash');
  const [selectedRole, setSelectedRole] = useState<SliceAgentRole>('implementer');
  const [liveGeminiReady, setLiveGeminiReady] = useState<boolean>(true);
  const [liveDeepSeekReady, setLiveDeepSeekReady] = useState<boolean>(true);
  const [linkDepth, setLinkDepth] = useState<1 | 2>(1);
  const [includeChildren, setIncludeChildren] = useState<boolean>(false);
  const [includeSiblings, setIncludeSiblings] = useState<boolean>(false);
  const [tokenBudget, setTokenBudget] = useState<number>(4000);
  const [streamProgress, setStreamProgress] = useState<{
    phase: string;
    message: string;
    promptTokens: number;
    completionTokens: number;
  } | null>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    fetch('/api/agent/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data) {
          if (typeof data.liveGeminiAvailable === 'boolean') {
            setLiveGeminiReady(data.liveGeminiAvailable);
          }
          if (typeof data.liveDeepSeekAvailable === 'boolean') {
            setLiveDeepSeekReady(data.liveDeepSeekAvailable);
          }
          if (data.defaultModel && typeof data.defaultModel === 'string') {
            setSelectedModel(data.defaultModel as GeminiModelId);
          }
        }
      })
      .catch(() => {
        // Offline / test fallback
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
      if (initialTab === 'xml' || initialTab === 'markdown' || initialTab === 'raw') {
        setPayloadFormat(initialTab);
      }
    }
  }, [initialTab]);

  useEffect(() => {
    if (activeCardId === DOC_ROOT_ID) {
      setSliceScope('all');
    } else if (initialScope) {
      setSliceScope(initialScope);
    }
  }, [initialScope, activeCardId]);

  const effectiveSliceCardId = sliceScope === 'all' ? DOC_ROOT_ID : activeCardId;

  const currentSession = useMemo(() => {
    return getOrCreateSliceSession(effectiveSliceCardId, sliceScope, doc);
  }, [effectiveSliceCardId, sliceScope, doc]);

  const sessionSummary = useMemo(() => {
    return computeSliceSessionSummary(currentSession);
  }, [currentSession]);

  const compileOptions = useMemo(
    () => ({
      linkDepth,
      includeImmediateChildren: includeChildren,
      includeImmediateSiblings: includeSiblings,
      tokenBudget,
    }),
    [linkDepth, includeChildren, includeSiblings, tokenBudget]
  );

  const cardSlice = useMemo(() => {
    return compileCardContextSlice(activeCardId, doc.cards, compileOptions);
  }, [activeCardId, doc.cards, compileOptions]);

  const fullDocSlice = useMemo(() => {
    return compileFullDocumentContextSlice(doc);
  }, [doc]);

  const rawDocumentMarkdown = useMemo(() => {
    return treeToMarkdown(doc);
  }, [doc]);

  // Flatten all file diffs across the session's commits for the Code Diffs review tab
  const allSliceDiffs = useMemo(() => {
    const list: Array<{
      messageId: string;
      commitSha?: string;
      commitMessage?: string;
      timestamp: string;
      diff: NonNullable<SliceAgentMessage['fileDiffs']>[number];
    }> = [];
    for (const msg of currentSession.messages) {
      if (msg.fileDiffs) {
        for (const d of msg.fileDiffs) {
          list.push({
            messageId: msg.id,
            commitSha: msg.commit?.sha,
            commitMessage: msg.commit?.message,
            timestamp: msg.timestamp,
            diff: d,
          });
        }
      }
    }
    return list;
  }, [currentSession.messages]);

  useEffect(() => {
    if (allSliceDiffs.length > 0 && !selectedDiffFile) {
      setSelectedDiffFile(allSliceDiffs[allSliceDiffs.length - 1].diff.id);
    } else if (allSliceDiffs.length === 0) {
      setSelectedDiffFile(null);
    }
  }, [allSliceDiffs, selectedDiffFile]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isPayloadTab =
    activeTab === 'xml' || activeTab === 'markdown' || activeTab === 'raw';

  const handleMainTabSelect = (tab: SliceInspectorTab) => {
    setActiveTab(tab);
    onTabChange?.(tab);
  };

  const handlePayloadFormatSelect = (fmt: 'xml' | 'markdown' | 'raw') => {
    setPayloadFormat(fmt);
    setActiveTab(fmt);
    onTabChange?.(fmt);
  };

  const handleScopeSelect = (scope: ContextSliceScope) => {
    setSliceScope(scope);
    onScopeChange?.(scope);
  };

  const totalCardsCount = Object.keys(doc.cards).length;

  const getActiveContent = (): string => {
    if (sliceScope === 'all') {
      if (payloadFormat === 'xml') return fullDocSlice.xmlSlice;
      if (payloadFormat === 'markdown') return fullDocSlice.markdownSlice;
      return rawDocumentMarkdown;
    }

    if (payloadFormat === 'xml') {
      return cardSlice?.xmlSlice || '';
    }
    if (payloadFormat === 'markdown') {
      return cardSlice?.markdownSlice || '';
    }
    return rawDocumentMarkdown;
  };

  const currentContent = getActiveContent();
  const currentTokens =
    sliceScope === 'all'
      ? fullDocSlice.tokenEstimate
      : cardSlice?.tokenEstimate || Math.ceil(currentContent.length / 4);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy content:', err);
    }
  };

  const handleSendAgentTurn = async (
    customPrompt?: string,
    actionPreset: SliceActionPreset = 'chat',
    overrideModel?: GeminiModelId,
    overrideRole?: SliceAgentRole
  ) => {
    const text = (customPrompt ?? promptInput).trim();
    if (!text || isDispatching) return;

    if (!customPrompt) {
      setPromptInput('');
    }
    setIsDispatching(true);

    const activeModel = overrideModel || selectedModel;
    const activeRole = overrideRole || selectedRole;
    const effectiveScope: ContextSliceScope =
      actionPreset === 'implement_full_spec' ? 'all' : sliceScope;

    if (actionPreset === 'implement_full_spec' && sliceScope !== 'all') {
      handleScopeSelect('all');
    }

    const targetSliceCardId = effectiveScope === 'all' ? DOC_ROOT_ID : activeCardId;
    const baseSession = getOrCreateSliceSession(targetSliceCardId, effectiveScope, doc);

    const userMsgId = `msg-${Date.now()}-user`;
    const userMsg: SliceAgentMessage = {
      id: userMsgId,
      sender: 'user',
      authorName: 'Architect',
      timestamp: 'Just now',
      content: text,
      sliceSnapshotTokens:
        effectiveScope === 'all' ? fullDocSlice.tokenEstimate : currentTokens,
      agentRole: activeRole,
      actionPreset,
    };

    const runningSession: SliceAgentSession = {
      ...baseSession,
      status: 'running',
      selectedModel: activeModel,
      selectedRole: activeRole,
      connectedAgent: `${formatModelDisplayName(activeModel)} • Sakuban Slice Runner`,
      updatedAt: 'Just now',
      messages: [...baseSession.messages, userMsg],
    };

    onUpsertSliceSession?.(targetSliceCardId, runningSession);

    try {
      const { agentMessage, tokenUsage, recommendedStatus } = await dispatchSliceAgentTurn({
        doc,
        activeCardId: targetSliceCardId,
        scope: effectiveScope,
        userPrompt: text,
        actionPreset,
        model: activeModel,
        agentRole: activeRole,
        existingSession: runningSession,
        compileOptions,
        onStreamProgress: (prog) => setStreamProgress(prog),
      });

      const updatedMessages = runningSession.messages.map((m) =>
        m.id === userMsgId
          ? {
              ...m,
              sliceSnapshotTokens: tokenUsage.promptTokens,
            }
          : m
      );

      const completedSession: SliceAgentSession = {
        ...runningSession,
        status: recommendedStatus,
        selectedModel: activeModel,
        selectedRole: activeRole,
        connectedAgent: `${formatModelDisplayName(tokenUsage.model || activeModel)} • Sakuban Slice Runner`,
        updatedAt: 'Just now',
        messages: [...updatedMessages, agentMessage],
      };

      onUpsertSliceSession?.(targetSliceCardId, completedSession);
      setTimeout(() => {
        threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } finally {
      setIsDispatching(false);
      setStreamProgress(null);
    }
  };

  const renderUnifiedDiffLines = (unifiedDiff: string) => {
    const lines = unifiedDiff.split('\n');
    return lines.map((line, i) => {
      if (line.startsWith('@@')) {
        return (
          <div
            key={i}
            className="px-3 py-0.5 bg-sky-950/60 text-sky-300 font-mono text-[11px] border-y border-sky-900/50"
          >
            {line}
          </div>
        );
      }
      if (line.startsWith('+')) {
        return (
          <div
            key={i}
            className="px-3 py-0.5 bg-emerald-950/45 text-emerald-300 font-mono text-[11.5px] whitespace-pre-wrap"
          >
            {line}
          </div>
        );
      }
      if (line.startsWith('-')) {
        return (
          <div
            key={i}
            className="px-3 py-0.5 bg-rose-950/45 text-rose-300 font-mono text-[11.5px] whitespace-pre-wrap"
          >
            {line}
          </div>
        );
      }
      return (
        <div
          key={i}
          className="px-3 py-0.5 text-stone-300 font-mono text-[11.5px] whitespace-pre-wrap"
        >
          {line}
        </div>
      );
    });
  };

  const allDocumentActiveSessions = Object.values(doc.sliceSessions || {}).filter(
    (s) => s.messages.length > 0
  );

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end bg-stone-900/35 dark:bg-black/65 backdrop-blur-2xs transition-all">
      <div className="w-full max-w-4xl bg-white dark:bg-zinc-900 h-full shadow-2xl flex flex-col border-l border-stone-200 dark:border-zinc-800 animate-in slide-in-from-right duration-200">
        {/* 1. Studio Header: Context Slice Target + Isolated Git Worktree Controls */}
        <div className="flex flex-col gap-2.5 px-5 py-3.5 border-b border-stone-200 dark:border-zinc-800 bg-stone-100/90 dark:bg-zinc-950/80">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="skeuo-seal p-2 rounded-[6px] bg-purple-500/15 dark:bg-purple-400/15 border border-purple-500/30 text-purple-700 dark:text-purple-300 shrink-0">
                <MessageSquareCode className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm font-bold text-stone-900 dark:text-zinc-100">
                    Context Slice & Agent Worktree Studio
                  </h2>
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-[4px] bg-stone-200/90 dark:bg-zinc-800 text-stone-700 dark:text-zinc-300 border border-stone-300/80 dark:border-zinc-700">
                    <GitBranch className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                    <span>{currentSession.worktreeBranch}</span>
                  </span>
                </div>
                <p className="text-[11px] text-stone-500 dark:text-zinc-400 truncate mt-0.5">
                  {sliceScope === 'all' ? (
                    <span>
                      Slice Scope:{' '}
                      <span className="font-semibold text-stone-800 dark:text-zinc-200">
                        Entire Document Tree
                      </span>{' '}
                      ({totalCardsCount} cards •{' '}
                      {sessionSummary && sessionSummary.totalTokensUsed > 0
                        ? `${sessionSummary.totalTokensUsed.toLocaleString()} tokens used in agent`
                        : `${currentTokens.toLocaleString()} context tokens mounted`}
                      )
                    </span>
                  ) : (
                    <span>
                      Slice Head:{' '}
                      <span className="font-semibold text-stone-800 dark:text-zinc-200">
                        {cardSlice?.targetCard.title}
                      </span>{' '}
                      (`#{cardSlice?.cardId}` • {cardSlice?.ancestorChain.length || 0} ancestors •{' '}
                      {cardSlice?.explicitLinks.length || 0} linked refs)
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Worktree Status Selector */}
              <select
                aria-label="Slice Worktree Status"
                value={currentSession.status}
                onChange={(e) => {
                  const newStatus = e.target.value as SliceSessionStatus;
                  if (onUpdateSliceStatus) {
                    onUpdateSliceStatus(effectiveSliceCardId, newStatus);
                  } else {
                    onUpsertSliceSession?.(effectiveSliceCardId, {
                      ...currentSession,
                      status: newStatus,
                    });
                  }
                }}
                className="skeuo-btn text-[11px] font-mono font-semibold px-2.5 py-1 rounded-[4px] bg-white dark:bg-zinc-800 border border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-200 cursor-pointer"
              >
                <option value="idle">Status: Idle</option>
                <option value="running">Status: Running</option>
                <option value="in_review">Status: In Review</option>
                <option value="merged">Status: Merged ✓</option>
                <option value="blocked">Status: Blocked</option>
              </select>

              {currentSession.status !== 'merged' && allSliceDiffs.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (onUpdateSliceStatus) {
                      onUpdateSliceStatus(effectiveSliceCardId, 'merged');
                    } else {
                      onUpsertSliceSession?.(effectiveSliceCardId, {
                        ...currentSession,
                        status: 'merged',
                      });
                    }
                  }}
                  className="skeuo-btn-emerald hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-[11px] font-semibold text-white transition-colors cursor-pointer"
                  title="Approve diffs, merge slice worktree, and mark target Sakuban card Done"
                >
                  <GitMerge className="w-3.5 h-3.5" />
                  <span>Merge Slice</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-md text-stone-400 hover:text-stone-700 dark:hover:text-zinc-200 hover:bg-stone-200/70 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                title="Close studio (Esc)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scope Bar + Active Lineage Pills */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-200/70 dark:border-zinc-800/70 flex-wrap">
            <div className="flex items-center bg-stone-200/80 dark:bg-zinc-800 p-0.5 rounded-[6px] text-xs font-medium">
              <button
                type="button"
                onClick={() => handleScopeSelect('active')}
                className={`px-2.5 py-1 rounded-[4px] transition-all flex items-center gap-1.5 cursor-pointer ${
                  sliceScope === 'active'
                    ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-2xs font-semibold'
                    : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
                }`}
                title="Bind Agent & Slice strictly to the active card, its ancestors, and its [[#links]]"
              >
                <Target className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Active Card</span>
              </button>

              <button
                type="button"
                onClick={() => handleScopeSelect('all')}
                className={`px-2.5 py-1 rounded-[4px] transition-all flex items-center gap-1.5 cursor-pointer ${
                  sliceScope === 'all'
                    ? 'bg-amber-600 text-white shadow-2xs font-semibold'
                    : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
                }`}
                title="Bind Agent & Slice to the Entire Document hierarchy"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Entire Document</span>
                <span className="text-[10px] font-mono opacity-90 bg-black/20 dark:bg-white/20 px-1 py-0.2 rounded">
                  {totalCardsCount}
                </span>
              </button>
            </div>

            {/* Live Context Slice Anatomy Strip */}
            <div className="flex items-center gap-2 text-[11px] font-mono text-stone-600 dark:text-zinc-400">
              {sessionSummary && sessionSummary.totalTokensUsed > 0 ? (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-100/90 dark:bg-purple-950/70 text-purple-900 dark:text-purple-200 border border-purple-300/70 dark:border-purple-800/70 tabular-nums"
                  title={`Actual tokens used across ${sessionSummary.messageCount} session messages: ${sessionSummary.promptTokensUsed.toLocaleString()} prompt + ${sessionSummary.completionTokensUsed.toLocaleString()} output`}
                >
                  <Cpu className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                  <span>
                    {sessionSummary.totalTokensUsed.toLocaleString()} tkn used (in:{' '}
                    {sessionSummary.promptTokensUsed.toLocaleString()} · out:{' '}
                    {sessionSummary.completionTokensUsed.toLocaleString()})
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-800/60 tabular-nums">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>Live Slice Mounted ({currentTokens.toLocaleString()} context tkn)</span>
                </span>
              )}

              {sessionSummary && (
                <span className="hidden md:inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-stone-200/70 dark:bg-zinc-800 text-stone-700 dark:text-zinc-300">
                  <GitCommit className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                  <span>{sessionSummary.commitCount} commits</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                    +{sessionSummary.insertions}
                  </span>
                  <span className="text-rose-600 dark:text-rose-400 font-semibold">
                    -{sessionSummary.deletions}
                  </span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 2. Primary Studio Navigation Tabs */}
        <div className="flex items-center justify-between px-5 pt-1.5 border-b border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950/50 overflow-x-auto">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleMainTabSelect('agent')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'agent'
                  ? 'border-purple-600 text-purple-800 dark:border-purple-400 dark:text-purple-300'
                  : 'border-transparent text-stone-500 hover:text-stone-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <MessageSquareCode className="w-3.5 h-3.5" />
              <span>Agent Thread & Spec Sync</span>
              {currentSession.messages.length > 0 && (
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300">
                  {currentSession.messages.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleMainTabSelect('diffs')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'diffs'
                  ? 'border-purple-600 text-purple-800 dark:border-purple-400 dark:text-purple-300'
                  : 'border-transparent text-stone-500 hover:text-stone-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <FileDiff className="w-3.5 h-3.5" />
              <span>Worktree Code Diffs</span>
              {allSliceDiffs.length > 0 && (
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300">
                  {allSliceDiffs.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleMainTabSelect('history')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'history'
                  ? 'border-purple-600 text-purple-800 dark:border-purple-400 dark:text-purple-300'
                  : 'border-transparent text-stone-500 hover:text-stone-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Commits & Slice History</span>
            </button>

            <button
              type="button"
              onClick={() => handlePayloadFormatSelect(payloadFormat)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                isPayloadTab
                  ? 'border-amber-600 text-amber-800 dark:border-amber-400 dark:text-amber-300'
                  : 'border-transparent text-stone-500 hover:text-stone-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>Compiled Slice (XML / MD)</span>
            </button>
          </div>
        </div>

        {/* 3. Tab Body Views */}
        {activeTab === 'agent' && (
          <div className="flex-1 flex flex-col min-h-0 bg-stone-50/60 dark:bg-zinc-900">
            {/* Mounted Context Slice Lineage + Live Gemini Model & Role Controls */}
            <div className="px-5 py-2.5 bg-stone-100/90 dark:bg-zinc-950/60 border-b border-stone-200/80 dark:border-zinc-800 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 text-xs overflow-x-auto">
                  <Layers className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="font-mono text-[10px] uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                    Bound Context:
                  </span>
                  {sliceScope === 'all' ? (
                    <span className="font-semibold text-stone-800 dark:text-zinc-200">
                      Entire Spec Document ({fullDocSlice.totalCards} Cards + {fullDocSlice.explicitLinks.length} Refs)
                    </span>
                  ) : (
                    <div className="flex items-center gap-1 flex-wrap">
                      {cardSlice?.ancestorChain.map((anc) => (
                        <React.Fragment key={anc.id}>
                          <button
                            type="button"
                            onClick={() => onSelectCard?.(anc.id)}
                            className="px-1.5 py-0.5 rounded bg-stone-200/80 dark:bg-zinc-800 text-stone-700 dark:text-zinc-300 text-[11px] font-mono hover:text-amber-700 cursor-pointer"
                          >
                            {anc.title}
                          </button>
                          <ArrowRight className="w-3 h-3 text-stone-400" />
                        </React.Fragment>
                      ))}
                      <span className="px-2 py-0.5 rounded bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-200 text-[11px] font-semibold border border-purple-300/60 dark:border-purple-800">
                        {cardSlice?.targetCard.title}
                      </span>
                      {(cardSlice?.explicitLinks.length || 0) > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 text-[10px] font-mono">
                          +{cardSlice?.explicitLinks.length} [[#links]]
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handlePayloadFormatSelect('xml')}
                  className="text-[11px] font-mono text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  Inspect Raw XML →
                </button>
              </div>

              {/* Multi-Model Provider Tier & System Role Bar */}
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-stone-200/60 dark:border-zinc-800/70 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                      liveDeepSeekReady || liveGeminiReady
                        ? 'bg-emerald-100/80 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border-emerald-300/70 dark:border-emerald-800/70'
                        : 'bg-amber-100/80 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border-amber-300/70 dark:border-amber-800/70'
                    }`}
                    title="Supports DeepSeek API (deepseek-flash V4.1 Flash & deepseek-v4-pro V4 Pro), Google Gemini Free Tier, OpenAI, and Anthropic"
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        liveDeepSeekReady || liveGeminiReady
                          ? 'bg-emerald-500 animate-pulse'
                          : 'bg-amber-500'
                      }`}
                    />
                    <span>
                      {liveDeepSeekReady
                        ? 'DeepSeek V4 Live + Multi-Model Ready'
                        : liveGeminiReady
                        ? 'Multi-Model Ready (Gemini Live • DeepSeek V4 Supported)'
                        : 'Deterministic Fallback Mode'}
                    </span>
                  </span>

                  <div className="flex items-center gap-1">
                    <label
                      htmlFor="gemini-model-select"
                      className="text-[10px] font-mono uppercase text-stone-500 dark:text-zinc-400"
                    >
                      Model:
                    </label>
                    <select
                      id="gemini-model-select"
                      value={selectedModel}
                      onChange={(e) => setSelectedModel(e.target.value as GeminiModelId)}
                      className="skeuo-btn text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-white dark:bg-zinc-800 border border-stone-300 dark:border-zinc-700 text-stone-800 dark:text-zinc-200 cursor-pointer"
                    >
                      {GEMINI_MODEL_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label} ({opt.tierBadge})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1">
                    <label
                      htmlFor="gemini-role-select"
                      className="text-[10px] font-mono uppercase text-stone-500 dark:text-zinc-400"
                    >
                      Role:
                    </label>
                    <select
                      id="gemini-role-select"
                      value={selectedRole}
                      onChange={(e) => setSelectedRole(e.target.value as SliceAgentRole)}
                      className="skeuo-btn text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-white dark:bg-zinc-800 border border-stone-300 dark:border-zinc-700 text-stone-800 dark:text-zinc-200 cursor-pointer"
                    >
                      {SLICE_AGENT_ROLE_OPTIONS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Slice Radius & Token Budget Guardrail Controls */}
              {sliceScope === 'active' && (
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-stone-200/60 dark:border-zinc-800/70 flex-wrap text-[11px] font-mono">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                      Slice Radius:
                    </span>
                    <button
                      type="button"
                      onClick={() => setLinkDepth((d) => (d === 1 ? 2 : 1))}
                      className={`px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                        linkDepth === 2
                          ? 'bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border-sky-300 dark:border-sky-800 font-semibold'
                          : 'bg-white dark:bg-zinc-800 text-stone-600 dark:text-zinc-400 border-stone-300 dark:border-zinc-700'
                      }`}
                      title="Toggle 1-hop vs 2-hop [[#link]] reference resolution"
                    >
                      {linkDepth}-Hop Links
                    </button>
                    <button
                      type="button"
                      onClick={() => setIncludeChildren((v) => !v)}
                      className={`px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                        includeChildren
                          ? 'bg-purple-100 dark:bg-purple-950/70 text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-800 font-semibold'
                          : 'bg-white dark:bg-zinc-800 text-stone-600 dark:text-zinc-400 border-stone-300 dark:border-zinc-700'
                      }`}
                      title="Include immediate child cards in compiled context slice"
                    >
                      +Children ({cardSlice?.immediateChildren?.length || 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => setIncludeSiblings((v) => !v)}
                      className={`px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                        includeSiblings
                          ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800 font-semibold'
                          : 'bg-white dark:bg-zinc-800 text-stone-600 dark:text-zinc-400 border-stone-300 dark:border-zinc-700'
                      }`}
                      title="Include immediate sibling cards in compiled context slice"
                    >
                      +Siblings ({cardSlice?.immediateSiblings?.length || 0})
                    </button>
                  </div>

                  {/* Token Budget Guardrail Meter */}
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                      Budget:
                    </span>
                    <select
                      aria-label="Context Slice Token Budget"
                      value={tokenBudget}
                      onChange={(e) => setTokenBudget(Number(e.target.value))}
                      className="skeuo-btn text-[10px] font-mono px-1.5 py-0.5 rounded bg-white dark:bg-zinc-800 border border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 cursor-pointer"
                    >
                      <option value={1000}>1,000 tkn</option>
                      <option value={2000}>2,000 tkn</option>
                      <option value={4000}>4,000 tkn</option>
                      <option value={8000}>8,000 tkn</option>
                      <option value={16000}>16,000 tkn</option>
                    </select>
                    <div
                      className="flex items-center gap-1.5"
                      title={`${currentTokens.toLocaleString()} / ${tokenBudget.toLocaleString()} token budget`}
                    >
                      <div className="w-16 h-1.5 rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            cardSlice?.isOverBudget
                              ? 'bg-rose-500'
                              : currentTokens / tokenBudget > 0.75
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                          }`}
                          style={{
                            width: `${Math.min(100, Math.round((currentTokens / tokenBudget) * 100))}%`,
                          }}
                        />
                      </div>
                      <span
                        className={`text-[10px] font-semibold tabular-nums ${
                          cardSlice?.isOverBudget
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-stone-600 dark:text-zinc-400'
                        }`}
                      >
                        {Math.round((currentTokens / tokenBudget) * 100)}%
                        {cardSlice?.isOverBudget ? ' (Over!)' : ''}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Conversation Stream */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 select-text">
              {currentSession.messages.length === 0 ? (
                <div className="skeuo-card rounded-xl p-6 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-center space-y-3 my-4">
                  <div className="w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 flex items-center justify-center mx-auto">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="space-y-1 max-w-lg mx-auto">
                    <h3 className="text-sm font-bold text-stone-900 dark:text-zinc-100">
                      {sliceScope === 'all'
                        ? `Multi-Model Agent Studio — Entire Specification Document (${fullDocSlice.totalCards} Cards)`
                        : 'Direct Multi-Model Agent Connection for This Context Slice'}
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-zinc-400 leading-relaxed">
                      Bound to worktree{' '}
                      <code className="font-mono text-purple-700 dark:text-purple-300">
                        {currentSession.worktreeBranch}
                      </code>{' '}
                      using{' '}
                      <span className="font-semibold text-stone-800 dark:text-zinc-200">
                        {formatModelDisplayName(selectedModel)}
                      </span>
                      . Dispatch an action below to implement this slice or the entire specification document, generate unified code diffs, and apply card updates directly to the Sakuban tree.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                    <button
                      type="button"
                      disabled={isDispatching}
                      onClick={() =>
                        handleSendAgentTurn(
                          sliceScope === 'all'
                            ? `Implement the entire specification document "${doc.title}" across its Miller-column hierarchy. Produce a multi-file git commit, unified code diffs, and card status/body updates.`
                            : 'Implement this Context Slice according to its ancestor constraints and linked specifications. Produce a git commit and unified code diffs.',
                          sliceScope === 'all' ? 'implement_full_spec' : 'implement'
                        )
                      }
                      className="skeuo-btn-agentic inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] text-xs font-semibold text-white cursor-pointer"
                    >
                      <GitCommit className="w-3.5 h-3.5" />
                      <span>
                        {sliceScope === 'all'
                          ? 'Implement Entire Spec Document'
                          : 'Implement Slice & Generate Diffs'}
                      </span>
                    </button>

                    {sliceScope !== 'all' && (
                      <button
                        type="button"
                        disabled={isDispatching}
                        onClick={() =>
                          handleSendAgentTurn(
                            `Implement the entire specification document "${doc.title}" (${fullDocSlice.totalCards} cards) as a unified architectural checkpoint with code diffs and tree updates.`,
                            'implement_full_spec'
                          )
                        }
                        className="skeuo-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] text-xs font-semibold text-white cursor-pointer"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>Implement Entire Spec ({fullDocSlice.totalCards} Cards)</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isDispatching}
                      onClick={() =>
                        handleSendAgentTurn(
                          sliceScope === 'all'
                            ? 'Audit the entire specification document and propose new child specification and task cards across the Miller columns.'
                            : 'Decompose this Context Slice into atomic child specification and task cards for the next Miller column.',
                          'decompose',
                          selectedModel,
                          'decomposer'
                        )
                      }
                      className="skeuo-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] text-xs font-semibold bg-white dark:bg-zinc-800 text-stone-800 dark:text-zinc-200 border border-stone-300 dark:border-zinc-700 hover:border-purple-400 cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                      <span>
                        {sliceScope === 'all'
                          ? 'Expand Full Spec Tree'
                          : 'Decompose Slice into Sub-Cards'}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                currentSession.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl border p-4 space-y-3 ${
                      msg.sender === 'user'
                        ? 'bg-stone-100/90 dark:bg-zinc-800/70 border-stone-300/80 dark:border-zinc-700 ml-6'
                        : 'skeuo-card bg-white dark:bg-zinc-900 border-stone-300 dark:border-zinc-800 mr-2'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-bold ${
                            msg.sender === 'agent'
                              ? 'text-purple-700 dark:text-purple-300'
                              : 'text-stone-800 dark:text-zinc-200'
                          }`}
                        >
                          {msg.authorName}
                        </span>
                        <span className="text-stone-400 dark:text-zinc-500 font-mono">
                          {msg.timestamp}
                        </span>
                      </div>
                      {msg.tokenUsage ? (
                        <span
                          className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-purple-100/90 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/70 tabular-nums"
                          title={`Actual tokens used (${msg.tokenUsage.model || 'gemini-3.8-flash'}): ${msg.tokenUsage.promptTokens.toLocaleString()} prompt + ${msg.tokenUsage.completionTokens.toLocaleString()} output`}
                        >
                          {msg.tokenUsage.totalTokens.toLocaleString()} tkn used (in:{' '}
                          {msg.tokenUsage.promptTokens.toLocaleString()} · out:{' '}
                          {msg.tokenUsage.completionTokens.toLocaleString()})
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-stone-200/70 dark:bg-zinc-800 text-stone-600 dark:text-zinc-400 tabular-nums">
                          Prompt Input: {msg.sliceSnapshotTokens.toLocaleString()} tkn
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-stone-800 dark:text-zinc-200 whitespace-pre-wrap leading-relaxed">
                      {msg.content}
                    </div>

                    {/* Attached Git Commit & Diff Delta Summary */}
                    {msg.commit && (
                      <div className="rounded-lg bg-stone-900 text-stone-100 p-3 border border-stone-700 space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 font-mono text-xs">
                            <GitCommit className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                              {msg.commit.sha}
                            </span>
                            <span className="font-semibold text-stone-100">
                              {msg.commit.message}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 font-mono text-[11px]">
                            <span className="text-stone-400">
                              {msg.commit.stats.filesChanged} file{msg.commit.stats.filesChanged > 1 ? 's' : ''}
                            </span>
                            <span className="text-emerald-400 font-semibold">
                              +{msg.commit.stats.insertions}
                            </span>
                            <span className="text-rose-400 font-semibold">
                              -{msg.commit.stats.deletions}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleMainTabSelect('diffs')}
                              className="px-2 py-0.5 rounded bg-stone-800 hover:bg-stone-700 text-amber-300 border border-stone-600 transition-colors cursor-pointer"
                            >
                              Inspect Diffs →
                            </button>
                          </div>
                        </div>

                        {msg.fileDiffs && msg.fileDiffs.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 border-t border-stone-800">
                            {msg.fileDiffs.map((df) => (
                              <button
                                key={df.id}
                                type="button"
                                onClick={() => {
                                  setSelectedDiffFile(df.id);
                                  handleMainTabSelect('diffs');
                                }}
                                className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-stone-800/80 hover:bg-stone-800 text-left font-mono text-[11px] cursor-pointer"
                              >
                                <span className="truncate text-stone-200">{df.path}</span>
                                <span className="shrink-0">
                                  <span className="text-emerald-400">+{df.insertions}</span>{' '}
                                  <span className="text-rose-400">-{df.deletions}</span>
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Attached Bi-Directional Sakuban Spec Mutations */}
                    {msg.specMutations && msg.specMutations.length > 0 && (
                      <div className="rounded-lg bg-amber-50/70 dark:bg-amber-950/25 border border-amber-300/80 dark:border-amber-800/70 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                            <span>Proposed Sakuban Tree Updates ({msg.specMutations.length})</span>
                          </span>
                          {msg.specMutations.some((m) => !m.applied) && (
                            <button
                              type="button"
                              onClick={() => {
                                if (onApplyAllSliceMutations) {
                                  onApplyAllSliceMutations(effectiveSliceCardId, msg.id);
                                } else {
                                  for (const mut of msg.specMutations || []) {
                                    if (!mut.applied) {
                                      onApplySliceMutation?.(effectiveSliceCardId, msg.id, mut.id);
                                    }
                                  }
                                }
                              }}
                              className="skeuo-btn-primary inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-semibold text-white cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Apply All to Sakuban Tree</span>
                            </button>
                          )}
                        </div>

                        <div className="space-y-2">
                          {msg.specMutations.map((mut) => (
                            <div
                              key={mut.id}
                              className="flex items-start justify-between gap-3 p-2.5 rounded-md bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800"
                            >
                              <div className="space-y-1 min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-[10px] font-mono uppercase px-1.5 py-0.2 rounded bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300 font-semibold">
                                    {mut.type === 'create_child' ? '+ Child Card' : '↻ Update Card'}
                                  </span>
                                  <span className="text-xs font-bold text-stone-900 dark:text-zinc-100">
                                    {mut.title}
                                  </span>
                                  <span className="text-[10px] font-mono text-stone-400">
                                    → #{mut.targetCardId}
                                  </span>
                                </div>
                                <p className="text-[11px] text-stone-600 dark:text-zinc-300 line-clamp-2">
                                  {mut.body}
                                </p>
                                <p className="text-[10px] text-stone-400 dark:text-zinc-500 italic">
                                  {mut.rationale}
                                </p>
                              </div>

                              <div className="shrink-0">
                                {mut.applied ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Applied</span>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onApplySliceMutation?.(
                                        effectiveSliceCardId,
                                        msg.id,
                                        mut.id
                                      )
                                    }
                                    className="skeuo-btn-primary inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold text-white cursor-pointer"
                                  >
                                    <CornerDownRight className="w-3 h-3" />
                                    <span>Apply to Tree</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}

              {isDispatching && (
                <div className="flex flex-col gap-2 p-4 rounded-xl bg-white dark:bg-zinc-900 border border-purple-300 dark:border-purple-800 text-xs text-purple-800 dark:text-purple-300">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5">
                      <Loader2 className="w-4 h-4 animate-spin text-purple-600 shrink-0" />
                      <span>
                        {formatModelDisplayName(selectedModel)} is streaming compiled{' '}
                        {sliceScope === 'all' ? 'Full Document Specification' : 'Context Slice'} (
                        {currentTokens.toLocaleString()} context tokens) on worktree{' '}
                        <code className="font-mono">{currentSession.worktreeBranch}</code>...
                      </span>
                    </div>
                    {streamProgress && (
                      <span className="px-2 py-0.5 rounded bg-purple-100 dark:bg-purple-950 text-[10px] font-mono font-semibold tabular-nums shrink-0">
                        {streamProgress.phase.toUpperCase()} • ~{streamProgress.completionTokens} out tkn
                      </span>
                    )}
                  </div>
                  {streamProgress?.message && (
                    <p className="text-[11px] font-mono text-stone-500 dark:text-zinc-400 truncate pl-6">
                      {streamProgress.message}
                    </p>
                  )}
                </div>
              )}
              <div ref={threadEndRef} />
            </div>

            {/* Composer & Quick Dispatch Presets */}
            <div className="p-4 bg-stone-100 dark:bg-zinc-950 border-t border-stone-200 dark:border-zinc-800 space-y-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400 dark:text-zinc-500 mr-1 shrink-0">
                  Dispatch:
                </span>
                <button
                  type="button"
                  disabled={isDispatching}
                  onClick={() =>
                    handleSendAgentTurn(
                      sliceScope === 'all'
                        ? `Implement the entire specification document "${doc.title}" across all ${fullDocSlice.totalCards} cards, create a git commit checkpoint, and output unified file diffs.`
                        : 'Implement the specification for this Context Slice, create a git commit checkpoint, and output the unified file diffs.',
                      sliceScope === 'all' ? 'implement_full_spec' : 'implement',
                      selectedModel,
                      'implementer'
                    )
                  }
                  className="skeuo-btn inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-white dark:bg-zinc-800 text-stone-700 dark:text-zinc-300 border border-stone-300 dark:border-zinc-700 hover:border-purple-400 cursor-pointer shrink-0"
                >
                  <GitCommit className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                  <span>{sliceScope === 'all' ? 'Implement Full Spec' : 'Implement Slice'}</span>
                </button>
                {sliceScope !== 'all' && (
                  <button
                    type="button"
                    disabled={isDispatching}
                    onClick={() =>
                      handleSendAgentTurn(
                        `Implement the entire specification document "${doc.title}" (${fullDocSlice.totalCards} cards) as a unified architectural checkpoint with code diffs and tree mutations.`,
                        'implement_full_spec',
                        selectedModel,
                        'implementer'
                      )
                    }
                    className="skeuo-btn inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-white dark:bg-zinc-800 text-stone-700 dark:text-zinc-300 border border-stone-300 dark:border-zinc-700 hover:border-amber-400 cursor-pointer shrink-0"
                  >
                    <Globe className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                    <span>Implement Entire Spec Doc</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={isDispatching}
                  onClick={() =>
                    handleSendAgentTurn(
                      'Decompose this Context Slice into concrete child cards (specs, tasks, constraints) for the next column.',
                      'decompose',
                      selectedModel,
                      'decomposer'
                    )
                  }
                  className="skeuo-btn inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-white dark:bg-zinc-800 text-stone-700 dark:text-zinc-300 border border-stone-300 dark:border-zinc-700 hover:border-purple-400 cursor-pointer shrink-0"
                >
                  <PlusCircle className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                  <span>Decompose into Sub-Cards</span>
                </button>
                <button
                  type="button"
                  disabled={isDispatching}
                  onClick={() =>
                    handleSendAgentTurn(
                      'Audit the current worktree code diffs against this Context Slice and propose card updates so the Sakuban specification matches the implementation.',
                      'sync_spec',
                      selectedModel,
                      'architect'
                    )
                  }
                  className="skeuo-btn inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-white dark:bg-zinc-800 text-stone-700 dark:text-zinc-300 border border-stone-300 dark:border-zinc-700 hover:border-purple-400 cursor-pointer shrink-0"
                >
                  <Sparkles className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  <span>Sync Spec from Diffs</span>
                </button>
                <button
                  type="button"
                  disabled={isDispatching}
                  onClick={() =>
                    handleSendAgentTurn(
                      'Run a fast constraint & lineage check on this slice and verify all ancestor invariants and [[#link]] references.',
                      'fast_qa',
                      liveDeepSeekReady ? 'deepseek-flash' : 'gemini-3.1-flash-lite',
                      'fast_reviewer'
                    )
                  }
                  className="skeuo-btn inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-white dark:bg-zinc-800 text-stone-700 dark:text-zinc-300 border border-stone-300 dark:border-zinc-700 hover:border-sky-400 cursor-pointer shrink-0"
                >
                  <Cpu className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                  <span>
                    {liveDeepSeekReady
                      ? 'Fast Check (DeepSeek V4 Flash)'
                      : 'Fast Check (3.1 Flash-Lite)'}
                  </span>
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendAgentTurn();
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  disabled={isDispatching}
                  placeholder={`Ask ${formatModelDisplayName(selectedModel)} to implement, refine, or decompose #${
                    sliceScope === 'all' ? 'full-document' : activeCardId
                  }...`}
                  className="skeuo-recessed flex-1 px-3.5 py-2 text-xs bg-white dark:bg-zinc-900 border border-stone-300 dark:border-zinc-700 rounded-[6px] text-stone-900 dark:text-zinc-100 focus:outline-none focus:border-purple-500"
                />
                <button
                  type="submit"
                  disabled={isDispatching || !promptInput.trim()}
                  className="skeuo-btn-agentic inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] text-xs font-semibold disabled:opacity-50 text-white transition-all cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send to {formatModelDisplayName(selectedModel)}</span>
                </button>
              </form>
            </div>
          </div>
        )}

        {/* 3B. Worktree Code Diffs View (Delta.dev Inspired) */}
        {activeTab === 'diffs' && (
          <div className="flex-1 flex flex-col min-h-0 bg-stone-50 dark:bg-zinc-900">
            {allSliceDiffs.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <FileDiff className="w-8 h-8 text-stone-400 mb-2" />
                <p className="text-sm font-bold text-stone-800 dark:text-zinc-200">
                  No Code Diffs in Worktree `{currentSession.worktreeBranch}` Yet
                </p>
                <p className="text-xs text-stone-500 dark:text-zinc-400 max-w-md mt-1 mb-4">
                  Dispatch the Slice Agent from the Agent Thread tab to implement this Context Slice and generate reviewable file diffs.
                </p>
                <button
                  type="button"
                  onClick={() => handleMainTabSelect('agent')}
                  className="skeuo-btn-agentic px-3.5 py-1.5 rounded-[5px] text-xs font-semibold text-white cursor-pointer"
                >
                  Go to Agent Thread
                </button>
              </div>
            ) : (
              <div className="flex-1 flex flex-col md:flex-row min-h-0">
                {/* Left Sidebar: Changed Files in Slice Worktree */}
                <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-stone-200 dark:border-zinc-800 bg-stone-100/70 dark:bg-zinc-950/50 overflow-y-auto p-3 space-y-1.5 shrink-0">
                  <div className="text-[10px] font-mono uppercase tracking-wider font-bold text-stone-500 dark:text-zinc-400 px-1.5 pb-1">
                    Changed Files ({allSliceDiffs.length})
                  </div>
                  {allSliceDiffs.map(({ diff, commitSha }) => {
                    const isSelected = selectedDiffFile === diff.id;
                    return (
                      <button
                        key={diff.id}
                        type="button"
                        onClick={() => setSelectedDiffFile(diff.id)}
                        className={`w-full text-left p-2 rounded-lg border text-xs transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-white dark:bg-zinc-900 border-purple-500 shadow-2xs'
                            : 'bg-transparent border-transparent hover:bg-stone-200/60 dark:hover:bg-zinc-800/60'
                        }`}
                      >
                        <div className="font-mono text-[11px] font-semibold text-stone-800 dark:text-zinc-200 truncate">
                          {diff.path.split('/').pop()}
                        </div>
                        <div className="font-mono text-[10px] text-stone-400 truncate">
                          {diff.path}
                        </div>
                        <div className="flex items-center justify-between mt-1 font-mono text-[10px]">
                          <span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                              +{diff.insertions}
                            </span>{' '}
                            <span className="text-rose-600 dark:text-rose-400 font-semibold">
                              -{diff.deletions}
                            </span>
                          </span>
                          {commitSha && (
                            <span className="text-stone-400">@{commitSha}</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Right Pane: Unified Diff Viewer + Per-File Review */}
                <div className="flex-1 flex flex-col min-h-0 overflow-y-auto p-4 space-y-4 select-text">
                  {allSliceDiffs.map(({ messageId, commitSha, commitMessage, diff }) => {
                    if (selectedDiffFile && diff.id !== selectedDiffFile) return null;
                    return (
                      <div
                        key={diff.id}
                        className="rounded-xl overflow-hidden border border-stone-300 dark:border-zinc-700 bg-stone-900 text-stone-100 shadow-md"
                      >
                        <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-stone-950 border-b border-stone-800 flex-wrap">
                          <div>
                            <div className="flex items-center gap-2 font-mono text-xs">
                              <span className="font-bold text-stone-100">{diff.path}</span>
                              <span className="text-emerald-400">+{diff.insertions}</span>
                              <span className="text-rose-400">-{diff.deletions}</span>
                              {commitSha && (
                                <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[10px]">
                                  commit {commitSha}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-stone-400 mt-0.5">
                              {diff.summary} {commitMessage ? `— ${commitMessage}` : ''}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onReviewSliceDiff?.(
                                  effectiveSliceCardId,
                                  messageId,
                                  diff.id,
                                  'approved'
                                )
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                                diff.reviewState === 'approved'
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-stone-800 hover:bg-stone-700 text-stone-300'
                              }`}
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{diff.reviewState === 'approved' ? 'Approved' : 'Approve Diff'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                onReviewSliceDiff?.(
                                  effectiveSliceCardId,
                                  messageId,
                                  diff.id,
                                  'changes_requested'
                                )
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                                diff.reviewState === 'changes_requested'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-stone-800 hover:bg-stone-700 text-stone-300'
                              }`}
                            >
                              <AlertCircle className="w-3 h-3" />
                              <span>Request Changes</span>
                            </button>
                          </div>
                        </div>

                        <div className="py-2 overflow-x-auto select-text cursor-text">
                          {renderUnifiedDiffLines(diff.unifiedDiff)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3C. Commits & Slice History View */}
        {activeTab === 'history' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-6 bg-stone-50/60 dark:bg-zinc-900 select-text">
            {/* Active Slice Commit Log */}
            <div className="space-y-3">
              <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-stone-600 dark:text-zinc-400 flex items-center gap-1.5">
                <GitCommit className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>
                  Commit & Checkpoint Timeline for `{currentSession.worktreeBranch}`
                </span>
              </h3>

              {currentSession.messages.filter((m) => m.commit).length === 0 ? (
                <div className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-stone-500">
                  No git commits recorded for this Context Slice yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {currentSession.messages
                    .filter((m) => m.commit)
                    .map((msg) => (
                      <div
                        key={msg.id}
                        className="skeuo-card p-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-3 flex-wrap"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 font-mono text-xs">
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 font-bold">
                              {msg.commit?.sha}
                            </span>
                            <span className="font-bold text-stone-900 dark:text-zinc-100">
                              {msg.commit?.message}
                            </span>
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-zinc-400 font-mono">
                            {msg.commit?.author} • {msg.timestamp} •{' '}
                            {msg.tokenUsage
                              ? `${msg.tokenUsage.totalTokens.toLocaleString()} tokens used (${msg.tokenUsage.promptTokens.toLocaleString()} prompt + ${msg.tokenUsage.completionTokens.toLocaleString()} output)`
                              : `${msg.sliceSnapshotTokens.toLocaleString()} tokens used`}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 font-mono text-xs">
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            +{msg.commit?.stats.insertions}
                          </span>
                          <span className="text-rose-600 dark:text-rose-400 font-semibold">
                            -{msg.commit?.stats.deletions}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleMainTabSelect('diffs')}
                            className="skeuo-btn px-2.5 py-1 rounded text-[11px] font-sans font-semibold bg-stone-100 dark:bg-zinc-800 text-stone-700 dark:text-zinc-200 cursor-pointer"
                          >
                            View Diff
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Document-Wide Active Slice Worktrees Rollup */}
            <div className="space-y-3 pt-4 border-t border-stone-200 dark:border-zinc-800">
              <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-stone-600 dark:text-zinc-400 flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                <span>All Active Context Slice Worktrees in Document ({allDocumentActiveSessions.length})</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {allDocumentActiveSessions.map((sess) => {
                  const sum = computeSliceSessionSummary(sess);
                  const cardTitle =
                    sess.sliceCardId === DOC_ROOT_ID
                      ? doc.title
                      : doc.cards[sess.sliceCardId]?.title || sess.sliceCardId;
                  return (
                    <button
                      key={sess.sliceCardId}
                      type="button"
                      onClick={() => {
                        if (sess.sliceCardId === DOC_ROOT_ID) {
                          handleScopeSelect('all');
                        } else {
                          handleScopeSelect('active');
                          onSelectCard?.(sess.sliceCardId);
                        }
                        handleMainTabSelect('agent');
                      }}
                      className="skeuo-card p-3 rounded-xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 hover:border-purple-400 text-left space-y-1.5 transition-all cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-stone-900 dark:text-zinc-100 truncate">
                          {cardTitle}
                        </span>
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300">
                          {sess.status.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between font-mono text-[11px] text-stone-500 dark:text-zinc-400">
                        <span className="truncate">{sess.worktreeBranch}</span>
                        {sum && (
                          <span className="tabular-nums">
                            {sum.totalTokensUsed.toLocaleString()} tkn • {sum.commitCount}c •{' '}
                            <span className="text-emerald-600 dark:text-emerald-400">+{sum.insertions}</span>{' '}
                            <span className="text-rose-600 dark:text-rose-400">-{sum.deletions}</span>
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 3D. Compiled Slice Payload View (XML / Markdown / Raw .md + Direct CLI Bridge) */}
        {isPayloadTab && (
          <>
            {/* Sub-header for Payload Format & CLI Bridge */}
            <div className="flex items-center justify-between gap-2 px-5 py-2 bg-stone-100 dark:bg-zinc-950/70 border-b border-stone-200 dark:border-zinc-800 flex-wrap">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handlePayloadFormatSelect('xml')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                    payloadFormat === 'xml'
                      ? 'bg-amber-600 text-white'
                      : 'bg-stone-200/70 dark:bg-zinc-800 text-stone-600 dark:text-zinc-300'
                  }`}
                >
                  <FileCode className="w-3.5 h-3.5" />
                  <span>{sliceScope === 'all' ? 'Full Agent XML' : 'Agent XML Slice'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handlePayloadFormatSelect('markdown')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                    payloadFormat === 'markdown'
                      ? 'bg-amber-600 text-white'
                      : 'bg-stone-200/70 dark:bg-zinc-800 text-stone-600 dark:text-zinc-300'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{sliceScope === 'all' ? 'Full Markdown Slice' : 'Markdown Slice'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handlePayloadFormatSelect('raw')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                    payloadFormat === 'raw'
                      ? 'bg-amber-600 text-white'
                      : 'bg-stone-200/70 dark:bg-zinc-800 text-stone-600 dark:text-zinc-300'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Raw Document .md</span>
                </button>
              </div>

              <div className="hidden sm:flex items-center gap-1.5 font-mono text-[11px] text-stone-500 dark:text-zinc-400">
                <Terminal className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>sakuban slice --id {effectiveSliceCardId}</span>
              </div>
            </div>

            {/* Code Content View (supports normal partial text selection without auto-select) */}
            <div className="flex-1 overflow-auto p-4 bg-stone-900 text-stone-100 font-mono text-xs leading-relaxed custom-horizontal-scroll select-text">
              <pre className="whitespace-pre-wrap select-text cursor-text font-mono text-[11.5px]">
                {currentContent}
              </pre>
            </div>
          </>
        )}

        {/* 4. Drawer Footer Status Bar with Copy Content Button at Bottom Right */}
        <div className="flex items-center justify-between gap-3 px-5 py-3 bg-stone-100 dark:bg-zinc-950 border-t border-stone-200 dark:border-zinc-800 text-[11px] text-stone-500 dark:text-zinc-400 font-mono">
          <div className="flex items-center gap-2 min-w-0 truncate">
            <LinkIcon className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>{currentContent.length.toLocaleString()} characters</span>
            <span>•</span>
            {sessionSummary && sessionSummary.totalTokensUsed > 0 ? (
              <span className="text-purple-700 dark:text-purple-300 font-semibold tabular-nums">
                {sessionSummary.totalTokensUsed.toLocaleString()} tokens used (
                {sessionSummary.promptTokensUsed.toLocaleString()} prompt +{' '}
                {sessionSummary.completionTokensUsed.toLocaleString()} completion)
              </span>
            ) : (
              <span className="tabular-nums">{currentTokens.toLocaleString()} context tokens</span>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {activeTab !== 'agent' && (
              <button
                type="button"
                onClick={() => handleMainTabSelect('agent')}
                className="skeuo-btn-agentic inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] text-xs font-sans font-semibold text-white transition-all cursor-pointer"
              >
                <MessageSquareCode className="w-3.5 h-3.5" />
                <span>Open Slice Agent</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopy}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[5px] text-xs font-sans font-semibold transition-all cursor-pointer ${
                copied
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'skeuo-btn-primary text-white'
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied Slice' : 'Copy Content'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
