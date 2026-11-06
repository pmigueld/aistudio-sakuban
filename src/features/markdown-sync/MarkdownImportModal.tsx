import React, { useState, useEffect } from 'react';
import { DocumentState } from '../../types';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Button,
  Textarea,
} from '../../components/ui';
import { markdownToTree, treeToMarkdown } from '../../lib/markdownEngine';
import { Upload, AlertCircle, RefreshCw } from 'lucide-react';

export interface MarkdownImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentDoc: DocumentState;
  onApplyMarkdown: (newDoc: DocumentState) => void;
}

export const MarkdownImportModal: React.FC<MarkdownImportModalProps> = ({
  isOpen,
  onClose,
  currentDoc,
  onApplyMarkdown,
}) => {
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setContent(treeToMarkdown(currentDoc));
      setError(null);
    }
  }, [isOpen, currentDoc]);

  const handleApply = () => {
    try {
      const parsed = markdownToTree(content);
      if (Object.keys(parsed.cards).length === 0) {
        setError(
          'Could not extract any cards from markdown. Please provide at least one heading or text.'
        );
        return;
      }
      onApplyMarkdown(parsed);
      onClose();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to parse markdown';
      setError(msg);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result;
      if (typeof text === 'string') {
        setContent(text);
        setError(null);
      }
    };
    reader.readAsText(file);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl max-h-[85vh]">
        <DialogHeader>
          <div>
            <DialogTitle>Raw Markdown Bi-Directional Sync</DialogTitle>
            <DialogDescription>
              Edit raw ATX headings or import an existing specification file. Metadata is preserved via invisible comments.
            </DialogDescription>
          </div>
        </DialogHeader>

        {/* Content Area */}
        <div className="flex-1 p-6 flex flex-col gap-3 overflow-hidden">
          {error && (
            <div className="flex items-center gap-2 p-3 text-xs rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-zinc-400">
            <span className="font-mono text-[11px]">
              Headings (# to ######) map directly to Miller columns 1 through 6
            </span>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-stone-700 dark:text-zinc-300 bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 rounded-md cursor-pointer transition-colors">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload .md file</span>
              <input
                type="file"
                accept=".md,text/markdown,text/plain"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          <Textarea
            variant="code"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={18}
            className="flex-1 resize-none p-4"
            placeholder="# 1. Root Specification..."
          />
        </div>

        <DialogFooter>
          <span className="text-xs text-stone-500 dark:text-zinc-400 font-mono">
            {content.length} characters · ~{Math.ceil(content.length / 4)} tokens
          </span>

          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="default" size="sm" onClick={handleApply}>
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Apply & Rebuild Tree</span>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
