import React, { useMemo } from 'react';
import { useMachine } from '@xstate/react';
import { CardNode, CardRole } from '../../types';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Button,
  Badge,
  Input,
  Card,
} from '../../components/ui';
import { compileCardContextSlice } from '../../lib/contextCompiler';
import { decomposeMachine, DEFAULT_PROVIDERS } from './decomposeMachine';
import { DecomposeSubCardList } from './DecomposeSubCardList';
import { Sparkles, Check, Cpu, Loader2, ArrowRight, AlertCircle } from 'lucide-react';

export interface DecomposeModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetCard: CardNode;
  allCards: Record<string, CardNode>;
  onApplySubCards: (subCards: Array<{ title: string; body: string; role: CardRole }>) => void;
}

export const DecomposeModal: React.FC<DecomposeModalProps> = ({
  isOpen,
  onClose,
  targetCard,
  allCards,
  onApplySubCards,
}) => {
  const [state, send] = useMachine(decomposeMachine, {
    input: { targetCard, allCards },
  });

  const { selectedProviderId, customPrompt, generatedCards, tokenUsage, error } = state.context;
  const isGenerating = state.matches('generating');

  const sliceResult = useMemo(() => {
    return compileCardContextSlice(targetCard.id, allCards);
  }, [targetCard.id, allCards]);

  const handleApply = () => {
    if (generatedCards.length > 0) {
      onApplySubCards(generatedCards);
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <DialogTitle>Agentic Card Decomposer</DialogTitle>
                <Badge variant="purple">Phase 2 Scaffolding</Badge>
              </div>
              <DialogDescription className="truncate max-w-md">
                Decomposing slice:{' '}
                <span className="font-semibold text-stone-700 dark:text-zinc-300">
                  "{targetCard.title}"
                </span>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 custom-horizontal-scroll">
          {error && (
            <div className="flex items-center gap-2 p-3 text-xs rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Provider Selector */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-zinc-300 mb-1.5">
              Provider-Agnostic Agent Adapter (Vercel AI SDK Compatible)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {DEFAULT_PROVIDERS.map((prov) => (
                <button
                  key={prov.id}
                  type="button"
                  onClick={() => send({ type: 'SET_PROVIDER', providerId: prov.id })}
                  className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                    selectedProviderId === prov.id
                      ? 'border-purple-500 bg-purple-50/50 dark:bg-purple-950/30 ring-1 ring-purple-500/50'
                      : 'border-stone-200 dark:border-zinc-800 hover:border-stone-300 dark:hover:border-zinc-700 bg-stone-50/50 dark:bg-zinc-900/40'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-stone-900 dark:text-zinc-100">
                      {prov.name}
                    </span>
                    {selectedProviderId === prov.id && (
                      <span className="w-4 h-4 rounded-full bg-purple-600 text-white flex items-center justify-center text-[10px]">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-stone-500 dark:text-zinc-400 line-clamp-2">
                    {prov.description}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Guidance Prompt */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-zinc-300 mb-1.5">
              Steering Guidance (Optional)
            </label>
            <Input
              value={customPrompt}
              onChange={(e) => send({ type: 'SET_PROMPT', prompt: e.target.value })}
              placeholder="e.g. Focus on offline syncing, edge-case failure modes, or unit tests..."
            />
          </div>

          {/* Context Slice Diagnostic */}
          <Card variant="recessed" className="p-3 space-y-1">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-zinc-300">
                <Cpu className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {tokenUsage ? 'Actual Agent Token Telemetry' : 'Deterministic Context Payload'}
                </span>
              </span>
              {tokenUsage ? (
                <Badge variant="purple" className="tabular-nums">
                  {tokenUsage.totalTokens.toLocaleString()} tokens used (prompt:{' '}
                  {tokenUsage.promptTokens.toLocaleString()} · output:{' '}
                  {tokenUsage.completionTokens.toLocaleString()})
                </Badge>
              ) : (
                <span className="font-mono text-[10px] text-stone-500 dark:text-zinc-400 tabular-nums">
                  {sliceResult?.tokenEstimate || 0} context tokens ·{' '}
                  {sliceResult?.ancestorChain.length || 0} ancestors
                </span>
              )}
            </div>
            <p className="text-[11px] text-stone-500 dark:text-zinc-400">
              Downstream models receive only the pure ancestor lineage and explicit{' '}
              <code className="text-amber-700 dark:text-amber-400 font-mono">[[#links]]</code>,
              guaranteeing deterministic prompt boundaries with no sibling drift.
            </p>
          </Card>

          {/* Decomposition Action Button */}
          {generatedCards.length === 0 && (
            <div className="text-center py-4">
              <Button
                variant="agentic"
                size="lg"
                onClick={() => send({ type: 'START_DECOMPOSE' })}
                disabled={isGenerating}
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Decomposing Execution Slice...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Run Decompose Protocol</span>
                  </>
                )}
              </Button>
            </div>
          )}

          {/* Generated Cards Review */}
          {generatedCards.length > 0 && (
            <DecomposeSubCardList
              cards={generatedCards}
              onUpdateCard={(index, field, value) =>
                send({ type: 'UPDATE_SUBCARD', index, field, value })
              }
              onRemoveCard={(index) => send({ type: 'REMOVE_SUBCARD', index })}
              onAddManualCard={() => send({ type: 'ADD_MANUAL_SUBCARD' })}
            />
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>

          <div className="flex items-center gap-2">
            {generatedCards.length > 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => send({ type: 'START_DECOMPOSE' })}
                disabled={isGenerating}
              >
                {isGenerating ? 'Regenerating...' : 'Re-run'}
              </Button>
            )}

            <Button
              variant="agentic"
              size="sm"
              onClick={handleApply}
              disabled={generatedCards.length === 0 || isGenerating}
            >
              <span>Apply {generatedCards.length} Sub-Cards</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
