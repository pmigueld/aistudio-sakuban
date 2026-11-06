import React from 'react';
import { Kbd } from '../../components/ui';

export const ShortcutsList: React.FC = () => {
  return (
    <div className="space-y-3">
      <div className="divide-y divide-stone-100 dark:divide-zinc-800 text-xs">
        <div className="flex items-center justify-between py-2">
          <span className="text-stone-700 dark:text-zinc-300 font-medium">Search & jump to section</span>
          <span className="font-mono text-stone-500 dark:text-zinc-400 text-[11px] flex items-center gap-1">
            <Kbd>Mod + K</Kbd>
            <span>or</span>
            <Kbd>/</Kbd>
          </span>
        </div>
        <div className="flex items-center justify-between py-2">
          <span className="text-stone-700 dark:text-zinc-300 font-medium">Pan canvas (2D scroll)</span>
          <span className="font-mono text-stone-500 dark:text-zinc-400 text-[11px] flex items-center gap-1">
            <Kbd>Drag Canvas</Kbd>
            <span>or</span>
            <Kbd>Space + Drag</Kbd>
          </span>
        </div>
        <div className="flex items-center justify-between py-2">
          <span className="text-stone-700 dark:text-zinc-300 font-medium">Navigate siblings</span>
          <Kbd>↑ / ↓</Kbd>
        </div>
        <div className="flex items-center justify-between py-2">
          <span className="text-stone-700 dark:text-zinc-300 font-medium">Focus parent (Col N-1)</span>
          <Kbd>←</Kbd>
        </div>
        <div className="flex items-center justify-between py-2">
          <span className="text-stone-700 dark:text-zinc-300 font-medium">Focus child (Col N+1)</span>
          <Kbd>→</Kbd>
        </div>
        <div className="flex items-center justify-between py-2">
          <span className="text-stone-700 dark:text-zinc-300 font-medium">Edit active card inline</span>
          <Kbd>Enter</Kbd>
        </div>
        <div className="flex items-center justify-between py-2">
          <span className="text-stone-700 dark:text-zinc-300 font-medium">Add sibling card below</span>
          <Kbd>Mod + Enter</Kbd>
        </div>
        <div className="flex items-center justify-between py-2">
          <span className="text-stone-700 dark:text-zinc-300 font-medium">Add child card in Col N+1</span>
          <Kbd>Mod + →</Kbd>
        </div>
        <div className="flex items-center justify-between py-2">
          <span className="text-stone-700 dark:text-zinc-300 font-medium">Delete active card</span>
          <Kbd>Delete / Mod + Backspace</Kbd>
        </div>
        <div className="flex items-center justify-between py-2">
          <span className="text-stone-700 dark:text-zinc-300 font-medium">Commit edits</span>
          <Kbd>Mod + Enter / Blur</Kbd>
        </div>
        <div className="flex items-center justify-between py-2">
          <span className="text-stone-700 dark:text-zinc-300 font-medium">Insert card link</span>
          <Kbd>Type [[</Kbd>
        </div>
      </div>
    </div>
  );
};
