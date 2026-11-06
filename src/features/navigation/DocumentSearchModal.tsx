import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  CardRole,
  CardStatus,
  DocumentState,
  ProjectWorkspaceState,
} from '../../types';
import {
  Badge,
  Button,
  Kbd,
  getRoleBadgeVariant,
  getStatusBadgeVariant,
} from '../../components/ui';
import {
  DocumentSearchResult,
  searchDocumentCards,
  searchWorkspaceDocuments,
} from '../../lib/searchEngine';
import {
  Search,
  X,
  CornerDownLeft,
  ChevronRight,
  Cpu,
  FileText,
  FolderTree,
  Hash,
  Layers,
  Filter,
} from 'lucide-react';

export interface DocumentSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeDocument: DocumentState;
  activeCardId: string;
  projectWorkspace: ProjectWorkspaceState;
  defaultScope?: 'document' | 'workspace';
  onSelectResult: (result: DocumentSearchResult, openSliceDrawer?: boolean) => void;
}

const ROLE_OPTIONS: Array<{ value: 'all' | CardRole; label: string }> = [
  { value: 'all', label: 'All Roles' },
  { value: 'spec', label: 'Spec' },
  { value: 'task', label: 'Task' },
  { value: 'constraint', label: 'Constraint' },
  { value: 'context', label: 'Context' },
];

const STATUS_OPTIONS: Array<{ value: 'all' | CardStatus; label: string }> = [
  { value: 'all', label: 'All Status' },
  { value: 'in-progress', label: 'In Progress' },
  { value: 'ready', label: 'Ready' },
  { value: 'done', label: 'Done' },
  { value: 'draft', label: 'Draft' },
  { value: 'blocked', label: 'Blocked' },
];

function HighlightedText({
  text,
  query,
}: {
  text: string;
  query: string;
}): React.ReactElement {
  const tokens = useMemo(() => {
    return query
      .trim()
      .split(/\s+/)
      .map((t) => t.replace(/^#/, '').trim())
      .filter((t) => t.length > 0);
  }, [query]);

  if (!text || tokens.length === 0) {
    return <>{text}</>;
  }

  const escapedTokens = tokens
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .sort((a, b) => b.length - a.length);

  if (escapedTokens.length === 0) {
    return <>{text}</>;
  }

  const regex = new RegExp(`(${escapedTokens.join('|')})`, 'gi');
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, i) => {
        const isMatch = tokens.some((t) => part.toLowerCase() === t.toLowerCase());
        if (isMatch) {
          return (
            <mark
              key={i}
              className="bg-amber-300/75 dark:bg-amber-500/35 text-stone-950 dark:text-amber-100 rounded-[2px] px-0.5 font-semibold"
            >
              {part}
            </mark>
          );
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </>
  );
}

export const DocumentSearchModal: React.FC<DocumentSearchModalProps> = ({
  isOpen,
  onClose,
  activeDocument,
  activeCardId,
  projectWorkspace,
  defaultScope = 'document',
  onSelectResult,
}) => {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'document' | 'workspace'>(defaultScope);
  const [roleFilter, setRoleFilter] = useState<'all' | CardRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | CardStatus>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const documentCount = useMemo(() => {
    return Object.values(projectWorkspace.nodes).filter((n) => n.type === 'document').length;
  }, [projectWorkspace.nodes]);

  const activeDocNode = projectWorkspace.nodes[projectWorkspace.openDocumentNodeId];

  useEffect(() => {
    if (isOpen) {
      setScope(projectWorkspace.activeView === 'project' ? 'workspace' : defaultScope);
      setSelectedIndex(0);
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    }
  }, [isOpen, defaultScope, projectWorkspace.activeView]);

  const results = useMemo(() => {
    if (!isOpen) return [];
    if (scope === 'workspace') {
      return searchWorkspaceDocuments(projectWorkspace, activeDocument, query, {
        roleFilter,
        statusFilter,
      });
    }
    return searchDocumentCards(activeDocument.cards, query, {
      roleFilter,
      statusFilter,
      documentNodeId: projectWorkspace.openDocumentNodeId,
      documentName: activeDocNode?.name || 'SPECIFICATION.md',
      documentTitle: activeDocument.title,
    });
  }, [
    isOpen,
    scope,
    projectWorkspace,
    activeDocument,
    query,
    roleFilter,
    statusFilter,
    activeDocNode?.name,
  ]);

  // Reset highlighted index when search query or filters change
  useEffect(() => {
    setSelectedIndex(0);
  }, [query, scope, roleFilter, statusFilter]);

  // Scroll active result into view when navigating with Up/Down arrows
  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const itemEl = listRef.current.querySelector(
      `[data-search-index="${selectedIndex}"]`
    ) as HTMLElement | null;
    if (itemEl && typeof itemEl.scrollIntoView === 'function') {
      itemEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex, isOpen]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (results.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % results.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (results.length > 0) {
        setSelectedIndex((prev) => (prev - 1 + results.length) % results.length);
      }
      return;
    }

    if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      const openSlice = e.metaKey || e.ctrlKey;
      onSelectResult(results[selectedIndex], openSlice);
      onClose();
      return;
    }
  };

  const activeFiltersCount =
    (roleFilter !== 'all' ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-12 sm:pt-16 px-3 sm:px-4 bg-black/50 dark:bg-black/70 backdrop-blur-xs animate-fadeIn"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Search Document Sections"
    >
      <div
        className="skeuo-panel w-full max-w-2xl rounded-[10px] bg-stone-100 dark:bg-zinc-900 border border-stone-300 dark:border-zinc-700 shadow-2xl overflow-hidden flex flex-col max-h-[82vh] text-stone-900 dark:text-zinc-100"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Top Search Input Bar */}
        <div className="flex items-center gap-2.5 px-3.5 py-3 bg-white dark:bg-zinc-900 border-b border-stone-300/90 dark:border-zinc-800">
          <Search className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              scope === 'workspace'
                ? 'Search across all project specifications (titles, #card-id, body, [[links]], section 2.1)...'
                : 'Jump to section title, #card-id, body text, [[#link]], or number (e.g. 2.1)...'
            }
            aria-label="Search sections input"
            className="flex-1 bg-transparent text-sm text-stone-900 dark:text-zinc-100 placeholder:text-stone-400 dark:placeholder:text-zinc-500 focus:outline-none"
          />

          {query && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              title="Clear search query"
              aria-label="Clear search query"
            >
              <X className="w-3.5 h-3.5" />
            </Button>
          )}

          <Button
            variant={showFilters || activeFiltersCount > 0 ? 'depressed' : 'recessed'}
            size="xs"
            onClick={() => setShowFilters((v) => !v)}
            title="Filter sections by Role or Status"
          >
            <Filter className="w-3 h-3" />
            <span>Filters</span>
            {activeFiltersCount > 0 && (
              <span className="px-1 rounded-full bg-amber-600 text-white text-[10px]">
                {activeFiltersCount}
              </span>
            )}
          </Button>

          <Button
            variant="recessed"
            size="xs"
            onClick={onClose}
            className="font-mono"
            title="Close search (Esc)"
          >
            ESC
          </Button>
        </div>

        {/* Scope & Metadata Subheader */}
        <div className="px-3.5 py-2 bg-stone-200/65 dark:bg-zinc-950/70 border-b border-stone-300/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <Button
              variant={scope === 'document' ? 'secondary' : 'ghost'}
              size="xs"
              onClick={() => setScope('document')}
            >
              <FileText className="w-3 h-3 text-amber-600 dark:text-amber-400" />
              <span className="truncate max-w-[180px]">Current Spec</span>
            </Button>

            {documentCount > 1 && (
              <Button
                variant={scope === 'workspace' ? 'secondary' : 'ghost'}
                size="xs"
                onClick={() => setScope('workspace')}
              >
                <FolderTree className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                <span>All Project Specs ({documentCount})</span>
              </Button>
            )}
          </div>

          <div className="text-[11px] font-mono text-stone-500 dark:text-zinc-400 tabular-nums">
            {query.trim() ? (
              <span>
                {results.length} {results.length === 1 ? 'match' : 'matches'}
              </span>
            ) : (
              <span>
                {results.length} {results.length === 1 ? 'section' : 'sections'} in outline
              </span>
            )}
          </div>
        </div>

        {/* Collapsible Role & Status Filter Strip */}
        {(showFilters || activeFiltersCount > 0) && (
          <div className="px-3.5 py-2 bg-stone-100 dark:bg-zinc-900/90 border-b border-stone-300/80 dark:border-zinc-800 space-y-1.5 text-[11px]">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-mono text-[10px] uppercase tracking-wider text-stone-500 dark:text-zinc-400 w-12 shrink-0">
                Role:
              </span>
              {ROLE_OPTIONS.map((opt) => (
                <Button
                  key={opt.value}
                  variant={roleFilter === opt.value ? 'default' : 'recessed'}
                  size="xs"
                  onClick={() => setRoleFilter(opt.value)}
                  className="font-mono"
                >
                  {opt.label}
                </Button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-mono text-[10px] uppercase tracking-wider text-stone-500 dark:text-zinc-400 w-12 shrink-0">
                Status:
              </span>
              {STATUS_OPTIONS.map((opt) => (
                <Button
                  key={opt.value}
                  variant={statusFilter === opt.value ? 'default' : 'recessed'}
                  size="xs"
                  onClick={() => setStatusFilter(opt.value)}
                  className="font-mono"
                >
                  {opt.label}
                </Button>
              ))}

              {activeFiltersCount > 0 && (
                <Button
                  variant="link"
                  size="xs"
                  onClick={() => {
                    setRoleFilter('all');
                    setStatusFilter('all');
                  }}
                  className="ml-auto text-[10px] font-mono"
                >
                  Reset filters
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Results List */}
        <div
          ref={listRef}
          className="flex-1 overflow-y-auto divide-y divide-stone-200/80 dark:divide-zinc-800/80 bg-stone-50/70 dark:bg-zinc-900/60"
        >
          {results.length === 0 ? (
            <div className="py-12 px-6 text-center space-y-2">
              <p className="text-sm font-semibold text-stone-700 dark:text-zinc-300">
                No matching specification sections found
              </p>
              <p className="text-xs text-stone-500 dark:text-zinc-400 max-w-md mx-auto">
                Try searching for a heading title, card slug (e.g.{' '}
                <code className="font-mono bg-stone-200/70 dark:bg-zinc-800 px-1 py-0.5 rounded">
                  #context-slicer
                </code>
                ), section number (<code className="font-mono">2.1</code>), or switch scope to{' '}
                <button
                  type="button"
                  onClick={() => setScope('workspace')}
                  className="text-amber-700 dark:text-amber-300 underline cursor-pointer font-medium"
                >
                  All Project Specs
                </button>
                .
              </p>
            </div>
          ) : (
            results.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              const isCurrentActiveCard =
                item.cardId === activeCardId &&
                (!item.documentNodeId ||
                  item.documentNodeId === projectWorkspace.openDocumentNodeId);
              const headingHashes = '#'.repeat(Math.min(6, Math.max(1, item.columnDepth)));

              return (
                <div
                  key={`${item.documentNodeId || 'doc'}-${item.cardId}`}
                  data-search-index={idx}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    onSelectResult(item, false);
                    onClose();
                  }}
                  className={`group px-3.5 py-2.5 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                    isSelected
                      ? 'bg-amber-500/15 dark:bg-amber-500/20'
                      : 'hover:bg-stone-200/50 dark:hover:bg-zinc-800/50'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    {/* Top Row: Document Badge (if workspace scope) + Ancestor Lineage Breadcrumbs */}
                    {(scope === 'workspace' || item.ancestorBreadcrumbs.length > 0) && (
                      <div className="flex items-center gap-1 flex-wrap text-[10px] font-mono text-stone-500 dark:text-zinc-400">
                        {scope === 'workspace' && item.documentName && (
                          <Badge variant="secondary">
                            <FileText className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
                            <span>{item.documentPath || item.documentName}</span>
                          </Badge>
                        )}

                        {scope === 'workspace' && item.ancestorBreadcrumbs.length > 0 && (
                          <ChevronRight className="w-2.5 h-2.5 text-stone-400 dark:text-zinc-600 shrink-0" />
                        )}

                        {item.ancestorBreadcrumbs.map((anc, aIdx) => (
                          <React.Fragment key={anc.id}>
                            {aIdx > 0 && (
                              <ChevronRight className="w-2.5 h-2.5 text-stone-400 dark:text-zinc-600 shrink-0" />
                            )}
                            <span className="truncate max-w-[170px]">{anc.title}</span>
                          </React.Fragment>
                        ))}
                      </div>
                    )}

                    {/* Main Title Row: Column/Section Number + Title + #ID + Role & Status */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge
                        variant="secondary"
                        title={`Miller Column ${item.columnDepth} (${headingHashes}) · Section ${item.hierarchicalNumber}`}
                      >
                        <Layers className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
                        <span>
                          Col {item.columnDepth} · {item.hierarchicalNumber}
                        </span>
                      </Badge>

                      <span className="text-xs sm:text-sm font-semibold text-stone-900 dark:text-zinc-100 truncate">
                        <HighlightedText text={item.title} query={query} />
                      </span>

                      <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-stone-500 dark:text-zinc-400">
                        <Hash className="w-2.5 h-2.5 opacity-70" />
                        <HighlightedText text={item.cardId} query={query} />
                      </span>

                      {isCurrentActiveCard && <Badge variant="amber">Focused</Badge>}
                    </div>

                    {/* Body Snippet Preview */}
                    {item.snippet && (
                      <p className="text-xs text-stone-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                        <HighlightedText text={item.snippet} query={query} />
                      </p>
                    )}
                  </div>

                  {/* Right Metadata & Quick Actions */}
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <div className="flex items-center gap-1">
                      <Badge variant={getRoleBadgeVariant(item.role)}>{item.role}</Badge>
                      <Badge variant={getStatusBadgeVariant(item.status)}>{item.status}</Badge>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="recessed"
                        size="xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectResult(item, true);
                          onClose();
                        }}
                        className="font-mono h-5 px-1.5 text-[10px]"
                        title="Select this card and open its Context Slice Studio (Mod+Enter)"
                      >
                        <Cpu className="w-2.5 h-2.5" />
                        <span>Slice</span>
                      </Button>

                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded-[4px] ${
                          isSelected
                            ? 'bg-amber-600 text-white font-semibold'
                            : 'text-stone-400 dark:text-zinc-500'
                        }`}
                      >
                        <span>Jump</span>
                        <CornerDownLeft className="w-2.5 h-2.5" />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Keyboard Hints */}
        <div className="px-3.5 py-2 bg-stone-200/80 dark:bg-zinc-950 border-t border-stone-300/90 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-stone-600 dark:text-zinc-400">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="inline-flex items-center gap-1">
              <Kbd variant="outline">↑↓</Kbd>
              <span>Navigate</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Kbd variant="outline">Enter</Kbd>
              <span>Jump to Section</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Kbd variant="outline">Mod+Enter</Kbd>
              <span>Open Context Slice</span>
            </span>
          </div>
          <span className="text-[10px] text-stone-500 dark:text-zinc-500">
            Shortcut: ⌘K / Ctrl+K or /
          </span>
        </div>
      </div>
    </div>
  );
};
