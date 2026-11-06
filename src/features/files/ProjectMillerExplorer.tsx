import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  ActiveHighlightStyle,
  CardNode,
  DocumentMode,
  PROJECT_ROOT_ID,
  ProjectFileNode,
  ProjectWorkspaceState,
} from '../../types';
import {
  computeProjectNodeMetrics,
  getProjectChildren,
  getProjectNodeLineage,
  getProjectNodePathString,
} from '../../lib/projectWorkspace';
import { getChildren, getRootCards } from '../../machines/workspaceMachine';
import {
  detectFileSystemPlatform,
  hasBoundNativeFileHandle,
} from '../../lib/nativeFilePicker';
import { HIGHLIGHT_STYLES } from '../outliner/card/highlightStyles';
import { useCanvasPanning } from '../outliner/canvas/useCanvasPanning';
import {
  Folder,
  FolderOpen,
  FileText,
  FolderPlus,
  FilePlus2,
  HardDriveUpload,
  FolderInput,
  Download,
  Share2,
  ArrowRight,
  ChevronRight,
  Edit3,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
  MoveRight,
  RotateCcw,
  Layers,
  Sparkles,
  Feather,
} from 'lucide-react';

export interface ProjectMillerExplorerProps {
  workspace: ProjectWorkspaceState;
  activeHighlightStyle?: ActiveHighlightStyle;
  readOnly?: boolean;
  onSelectNode: (nodeId: string) => void;
  onOpenDocumentInOutliner: (docNodeId: string, initialCardId?: string) => void;
  onCreateFolder: (parentId: string | null, name: string, description?: string) => void;
  onCreateDocument: (
    parentId: string | null,
    filename: string,
    title?: string,
    mode?: DocumentMode
  ) => void;
  onRenameNode: (nodeId: string, newName: string, newDescription?: string) => void;
  onMoveNode: (nodeId: string, targetFolderId: string | null) => void;
  onReorderNode: (nodeId: string, direction: 'up' | 'down') => void;
  onDuplicateDocument: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onNativeOpenFiles: (targetFolderId: string | null) => void;
  onNativeMountDirectory: (targetFolderId: string | null) => void;
  onNativeSaveDocument: (docNodeId: string, preferMobileShare?: boolean) => void;
  onResetWorkspaceToSample: () => void;
}

interface MillerFileColumn {
  columnIndex: number;
  columnTitle: string;
  parentFolderId: string | null;
  parentFolderNode: ProjectFileNode | null;
  items: ProjectFileNode[];
}

export const ProjectMillerExplorer: React.FC<ProjectMillerExplorerProps> = ({
  workspace,
  activeHighlightStyle = 'blue',
  readOnly = false,
  onSelectNode,
  onOpenDocumentInOutliner,
  onCreateFolder,
  onCreateDocument,
  onRenameNode,
  onMoveNode,
  onReorderNode,
  onDuplicateDocument,
  onDeleteNode,
  onNativeOpenFiles,
  onNativeMountDirectory,
  onNativeSaveDocument,
  onResetWorkspaceToSample,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { isPanning, isSpacePressed, isDraggingRef, handlePointerDown } =
    useCanvasPanning(containerRef, false);

  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const [creatingInParentId, setCreatingInParentId] = useState<string | null | undefined>(
    undefined
  );
  const [creatingType, setCreatingType] = useState<'folder' | 'document'>('document');
  const [newItemName, setNewItemName] = useState('');
  const [newItemSubtitle, setNewItemSubtitle] = useState('');
  const [newItemMode, setNewItemMode] = useState<DocumentMode>('plain');

  const [movingNodeId, setMovingNodeId] = useState<string | null>(null);

  const platformCaps = useMemo(() => detectFileSystemPlatform(), []);
  const highlightTheme = HIGHLIGHT_STYLES[activeHighlightStyle] || HIGHLIGHT_STYLES.blue;

  // Active lineage from Column 1 root down to activeNodeId
  const activeLineage = useMemo(() => {
    return getProjectNodeLineage(workspace.activeNodeId, workspace.nodes);
  }, [workspace.activeNodeId, workspace.nodes]);

  const activeLineageSet = useMemo(() => new Set(activeLineage), [activeLineage]);

  // Determine the folder chain to render as Miller Columns 1..K
  const folderChainIds = useMemo(() => {
    const folders: string[] = [];
    for (const id of activeLineage) {
      const node = workspace.nodes[id];
      if (node?.type === 'folder') {
        folders.push(id);
      }
    }
    return folders;
  }, [activeLineage, workspace.nodes]);

  // Build Miller Columns 1..K
  const fileColumns = useMemo<MillerFileColumn[]>(() => {
    const cols: MillerFileColumn[] = [
      {
        columnIndex: 1,
        columnTitle: '1. Project Directories & Root Specs',
        parentFolderId: null,
        parentFolderNode: null,
        items: getProjectChildren(null, workspace.nodes),
      },
    ];

    folderChainIds.forEach((folderId, idx) => {
      const folderNode = workspace.nodes[folderId];
      if (!folderNode) return;
      cols.push({
        columnIndex: idx + 2,
        columnTitle: `${idx + 2}. ${folderNode.name}/`,
        parentFolderId: folderId,
        parentFolderNode: folderNode,
        items: getProjectChildren(folderId, workspace.nodes),
      });
    });

    return cols;
  }, [workspace.nodes, folderChainIds]);

  // Determine which document is shown in the rightmost Specification Preview Column
  const previewDocumentNode = useMemo<ProjectFileNode | null>(() => {
    const activeNode = workspace.nodes[workspace.activeNodeId];
    if (activeNode?.type === 'document') {
      return activeNode;
    }
    if (activeNode?.type === 'folder') {
      // If a folder is selected, check if it has a direct child document, or fall back to openDocumentNodeId
      const childDocs = getProjectChildren(activeNode.id, workspace.nodes).filter(
        (n) => n.type === 'document'
      );
      if (childDocs.length > 0) {
        return childDocs[0];
      }
    }
    const fallbackOpen = workspace.nodes[workspace.openDocumentNodeId];
    return fallbackOpen?.type === 'document' ? fallbackOpen : null;
  }, [workspace.activeNodeId, workspace.openDocumentNodeId, workspace.nodes]);

  // Project-wide metrics
  const rootMetrics = useMemo(() => {
    return computeProjectNodeMetrics(PROJECT_ROOT_ID, workspace.nodes);
  }, [workspace.nodes]);

  // All available folders for the "Move to Folder" selector
  const allFolders = useMemo(() => {
    return Object.values(workspace.nodes).filter((n) => n.type === 'folder');
  }, [workspace.nodes]);

  const startInlineEdit = useCallback(
    (nodeId: string) => {
      if (readOnly) return;
      if (nodeId === PROJECT_ROOT_ID) {
        setEditingNodeId(PROJECT_ROOT_ID);
        setEditName(workspace.projectTitle);
        setEditDescription(workspace.projectDescription);
        return;
      }
      const node = workspace.nodes[nodeId];
      if (!node) return;
      setEditingNodeId(nodeId);
      setEditName(node.name);
      setEditDescription(node.description || '');
    },
    [readOnly, workspace.projectTitle, workspace.projectDescription, workspace.nodes]
  );

  const commitInlineEdit = useCallback(() => {
    if (!editingNodeId) return;
    if (editName.trim()) {
      onRenameNode(editingNodeId, editName.trim(), editDescription.trim());
    }
    setEditingNodeId(null);
  }, [editingNodeId, editName, editDescription, onRenameNode]);

  const openCreatorModal = useCallback(
    (parentId: string | null, type: 'folder' | 'document') => {
      if (readOnly) return;
      setCreatingInParentId(parentId);
      setCreatingType(type);
      setNewItemName(type === 'folder' ? 'new-module' : 'new-spec.md');
      setNewItemSubtitle(
        type === 'folder' ? 'Architectural subsystem specifications' : 'New Subsystem Specification'
      );
      setNewItemMode('plain');
    },
    [readOnly]
  );

  const handleConfirmCreate = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (creatingInParentId === undefined) return;
      if (creatingType === 'folder') {
        onCreateFolder(creatingInParentId, newItemName, newItemSubtitle);
      } else {
        onCreateDocument(creatingInParentId, newItemName, newItemSubtitle, newItemMode);
      }
      setCreatingInParentId(undefined);
    },
    [
      creatingInParentId,
      creatingType,
      newItemName,
      newItemSubtitle,
      newItemMode,
      onCreateFolder,
      onCreateDocument,
    ]
  );

  // Keyboard navigation across the Miller-column file tree
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (editingNodeId || creatingInParentId !== undefined) return;

      const activeId = workspace.activeNodeId;
      const activeNode = workspace.nodes[activeId];

      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        if (activeId === PROJECT_ROOT_ID) return;
        const parentId = activeNode ? activeNode.parentId : null;
        const siblings = getProjectChildren(parentId, workspace.nodes);
        const idx = siblings.findIndex((s) => s.id === activeId);
        if (idx === -1) return;
        const nextIdx =
          e.key === 'ArrowUp'
            ? Math.max(0, idx - 1)
            : Math.min(siblings.length - 1, idx + 1);
        if (siblings[nextIdx]) {
          onSelectNode(siblings[nextIdx].id);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (activeId === PROJECT_ROOT_ID) return;
        if (activeNode?.parentId && workspace.nodes[activeNode.parentId]) {
          onSelectNode(activeNode.parentId);
        } else {
          onSelectNode(PROJECT_ROOT_ID);
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (activeId === PROJECT_ROOT_ID) {
          const roots = getProjectChildren(null, workspace.nodes);
          if (roots[0]) onSelectNode(roots[0].id);
          return;
        }
        if (activeNode?.type === 'folder') {
          const children = getProjectChildren(activeNode.id, workspace.nodes);
          if (children[0]) onSelectNode(children[0].id);
        } else if (activeNode?.type === 'document') {
          onOpenDocumentInOutliner(activeNode.id);
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (activeNode?.type === 'document') {
          onOpenDocumentInOutliner(activeNode.id);
        } else if (activeId === PROJECT_ROOT_ID || activeNode?.type === 'folder') {
          startInlineEdit(activeId);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    workspace.activeNodeId,
    workspace.nodes,
    editingNodeId,
    creatingInParentId,
    onSelectNode,
    onOpenDocumentInOutliner,
    startInlineEdit,
  ]);

  // Smooth auto-scroll active file card into view
  useEffect(() => {
    if (isDraggingRef.current) return;
    const el = document.getElementById(`project-node-${workspace.activeNodeId}`);
    const container = containerRef.current;
    if (!el || !container) return;

    const raf = requestAnimationFrame(() => {
      const rect = el.getBoundingClientRect();
      const cRect = container.getBoundingClientRect();
      const deltaX = rect.left + rect.width / 2 - (cRect.left + cRect.width / 2);
      const deltaY = rect.top + rect.height / 2 - (cRect.top + cRect.height / 2);
      if (Math.abs(deltaX) > 40 || Math.abs(deltaY) > 40) {
        container.scrollBy({ left: deltaX, top: deltaY, behavior: 'smooth' });
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [workspace.activeNodeId, isDraggingRef]);

  const isRootSelected = workspace.activeNodeId === PROJECT_ROOT_ID;

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      className={`relative flex-1 w-full h-full overflow-auto bg-transparent custom-horizontal-scroll focus:outline-none flex ${
        isPanning
          ? 'cursor-grabbing select-none'
          : isSpacePressed
          ? 'cursor-grab select-none'
          : 'cursor-default'
      }`}
      tabIndex={0}
    >
      <div className="m-auto min-w-max min-h-max p-8 md:p-14 lg:p-20 flex items-start gap-8">
        {/* COLUMN 0: PROJECT WORKSPACE ROOT & NATIVE FILE PICKER BRIDGE */}
        <div className="w-[330px] shrink-0 flex flex-col">
          <div className="project-column-label mb-2.5 px-1 flex items-center justify-between text-[11px] font-mono text-stone-500 dark:text-zinc-400">
            <span>0. Project Workspace Root</span>
            <span className="tabular-nums">{platformCaps.platform}</span>
          </div>

          <div
            id={`project-node-${PROJECT_ROOT_ID}`}
            onClick={() => onSelectNode(PROJECT_ROOT_ID)}
            className={`skeuo-card relative rounded-[8px] p-5 transition-all cursor-pointer border ${
              isRootSelected
                ? `skeuo-card-active ${highlightTheme.surfaceClasses}`
                : 'border-stone-300/90 dark:border-zinc-800 hover:border-stone-400 dark:hover:border-zinc-700'
            }`}
          >
            {editingNodeId === PROJECT_ROOT_ID ? (
              <div className="space-y-2.5" onClick={(e) => e.stopPropagation()}>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitInlineEdit();
                    if (e.key === 'Escape') setEditingNodeId(null);
                  }}
                  autoFocus
                  className="skeuo-recessed w-full px-2.5 py-1.5 text-sm font-semibold text-stone-900 dark:text-zinc-100 rounded-[4px] bg-white dark:bg-zinc-900 border border-amber-500 focus:outline-none"
                  placeholder="Project Title"
                />
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={3}
                  className="skeuo-recessed w-full px-2.5 py-1.5 text-xs text-stone-800 dark:text-zinc-200 rounded-[4px] bg-white dark:bg-zinc-900 border border-stone-300 dark:border-zinc-700 focus:outline-none"
                  placeholder="Project description"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingNodeId(null)}
                    className="px-2.5 py-1 text-xs text-stone-600 dark:text-zinc-400 hover:text-stone-900"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={commitInlineEdit}
                    className="skeuo-btn-primary px-3 py-1 text-xs font-semibold text-white rounded-[4px]"
                  >
                    Save
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono text-amber-700 dark:text-amber-400 mb-1">
                      Specification Repository
                    </div>
                    <h2 className="text-base font-bold tracking-tight text-stone-900 dark:text-zinc-100 leading-snug">
                      {workspace.projectTitle}
                    </h2>
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        startInlineEdit(PROJECT_ROOT_ID);
                      }}
                      className="p-1.5 rounded-[4px] text-stone-400 hover:text-stone-800 dark:hover:text-zinc-200 hover:bg-stone-200/60 dark:hover:bg-zinc-800 transition-colors shrink-0"
                      title="Rename Project Workspace"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <p className="mt-2 text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
                  {workspace.projectDescription}
                </p>

                {/* Clean unboxed tabular metadata with middle-dot separators */}
                <div className="mt-3.5 pt-3 border-t border-stone-200/90 dark:border-zinc-800/90 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono text-stone-500 dark:text-zinc-400 tabular-nums">
                  <span>{rootMetrics.folderCount} folders</span>
                  <span aria-hidden="true">·</span>
                  <span>{rootMetrics.documentCount} specs</span>
                  <span aria-hidden="true">·</span>
                  <span>{rootMetrics.cardCount} cards</span>
                  <span aria-hidden="true">·</span>
                  {rootMetrics.tokensUsed > 0 ? (
                    <span className="text-purple-700 dark:text-purple-300 font-semibold">
                      {rootMetrics.tokensUsed.toLocaleString()} tkn used
                    </span>
                  ) : (
                    <span>{rootMetrics.tokenEstimate.toLocaleString()} tkn</span>
                  )}
                </div>

                {/* Native File & Directory Picker Bridge Controls */}
                <div className="mt-4 pt-3 border-t border-stone-200/90 dark:border-zinc-800/90 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-zinc-400">
                    <span className="font-medium text-stone-700 dark:text-zinc-300">
                      Native File System Bridge
                    </span>
                    <span className="font-mono text-[10px] truncate max-w-[155px]" title={platformCaps.label}>
                      {platformCaps.label}
                    </span>
                  </div>

                  {!readOnly && (
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNativeOpenFiles(null);
                        }}
                        className="skeuo-btn inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[5px] text-xs font-medium bg-white dark:bg-zinc-800 text-stone-800 dark:text-zinc-200 border border-stone-300/90 dark:border-zinc-700 cursor-pointer whitespace-nowrap"
                        title="Open one or more .md specification files via Native Desktop / Mobile File Picker"
                      >
                        <HardDriveUpload className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                        <span>Open File(s)</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNativeMountDirectory(null);
                        }}
                        className="skeuo-btn inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[5px] text-xs font-medium bg-white dark:bg-zinc-800 text-stone-800 dark:text-zinc-200 border border-stone-300/90 dark:border-zinc-700 cursor-pointer whitespace-nowrap"
                        title="Mount or import an entire directory tree of .md specifications into Miller columns"
                      >
                        <FolderInput className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                        <span>Mount Folder</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openCreatorModal(null, 'folder');
                        }}
                        className="skeuo-btn inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[5px] text-xs font-medium bg-white dark:bg-zinc-800 text-stone-700 dark:text-zinc-300 border border-stone-300/90 dark:border-zinc-700 cursor-pointer whitespace-nowrap"
                      >
                        <FolderPlus className="w-3.5 h-3.5 text-stone-500 dark:text-zinc-400 shrink-0" />
                        <span>New Folder</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openCreatorModal(null, 'document');
                        }}
                        className="skeuo-btn inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[5px] text-xs font-medium bg-white dark:bg-zinc-800 text-stone-700 dark:text-zinc-300 border border-stone-300/90 dark:border-zinc-700 cursor-pointer whitespace-nowrap"
                      >
                        <FilePlus2 className="w-3.5 h-3.5 text-stone-500 dark:text-zinc-400 shrink-0" />
                        <span>New Spec</span>
                      </button>
                    </div>
                  )}

                  {!readOnly && (
                    <div className="pt-1 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onResetWorkspaceToSample();
                        }}
                        className="inline-flex items-center gap-1 text-[11px] text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200 cursor-pointer"
                        title="Reset entire project tree to default Sakuban Living Specification workspace"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset Project Tree</span>
                      </button>
                      <span className="text-[10px] font-mono text-stone-400 dark:text-zinc-500">
                        Arrow keys + Enter
                      </span>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* MILLER COLUMNS 1..K: FOLDERS, SUBFOLDERS & SPECIFICATION FILES */}
        {fileColumns.map((col) => (
          <div key={col.parentFolderId ?? 'root-col'} className="w-[340px] shrink-0 flex flex-col">
            {/* Column Header */}
            <div className="project-column-label mb-2.5 px-1 flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-stone-500 dark:text-zinc-400 truncate">
                {col.columnTitle}
              </span>
              {!readOnly && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openCreatorModal(col.parentFolderId, 'folder')}
                    className="px-1.5 py-0.5 rounded-[4px] text-[11px] text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 hover:bg-stone-200/70 dark:hover:bg-zinc-800 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Create subfolder in this column"
                  >
                    <FolderPlus className="w-3 h-3" />
                    <span>+Folder</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreatorModal(col.parentFolderId, 'document')}
                    className="px-1.5 py-0.5 rounded-[4px] text-[11px] text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 hover:bg-stone-200/70 dark:hover:bg-zinc-800 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Create new Markdown specification in this column"
                  >
                    <FilePlus2 className="w-3 h-3" />
                    <span>+Spec</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNativeOpenFiles(col.parentFolderId)}
                    className="px-1.5 py-0.5 rounded-[4px] text-[11px] text-amber-700 dark:text-amber-400 hover:bg-amber-500/10 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Import local .md files into this folder via Native File Picker"
                  >
                    <HardDriveUpload className="w-3 h-3" />
                    <span>Import</span>
                  </button>
                </div>
              )}
            </div>

            {/* Column Well */}
            <div className="skeuo-column-well rounded-[8px] p-2 space-y-2 border border-stone-300/70 dark:border-zinc-800/80">
              {col.items.length === 0 ? (
                <div className="p-6 text-center rounded-[6px] border border-dashed border-stone-300 dark:border-zinc-800">
                  <p className="text-xs text-stone-500 dark:text-zinc-400 mb-3">
                    This directory is empty. Add a specification document, subfolder, or import local `.md` files.
                  </p>
                  {!readOnly && (
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => openCreatorModal(col.parentFolderId, 'document')}
                        className="skeuo-btn px-3 py-1.5 rounded-[5px] text-xs font-medium bg-white dark:bg-zinc-800 text-stone-800 dark:text-zinc-200 border border-stone-300 dark:border-zinc-700 cursor-pointer"
                      >
                        Create Spec (.md)
                      </button>
                      <button
                        type="button"
                        onClick={() => onNativeOpenFiles(col.parentFolderId)}
                        className="skeuo-btn px-3 py-1.5 rounded-[5px] text-xs font-medium bg-white dark:bg-zinc-800 text-amber-800 dark:text-amber-300 border border-stone-300 dark:border-zinc-700 cursor-pointer"
                      >
                        Open Local File
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                col.items.map((item, idx) => {
                  const isActive = workspace.activeNodeId === item.id;
                  const isInLineage = activeLineageSet.has(item.id);
                  const isCurrentlyOpenDoc = workspace.openDocumentNodeId === item.id;
                  const metrics = computeProjectNodeMetrics(item.id, workspace.nodes);
                  const isEditingThis = editingNodeId === item.id;
                  const isMovingThis = movingNodeId === item.id;

                  return (
                    <div
                      key={item.id}
                      id={`project-node-${item.id}`}
                      onClick={() => onSelectNode(item.id)}
                      onDoubleClick={() => {
                        if (item.type === 'document') {
                          onOpenDocumentInOutliner(item.id);
                        } else {
                          startInlineEdit(item.id);
                        }
                      }}
                      className={`skeuo-card group relative rounded-[6px] p-3.5 transition-all cursor-pointer border ${
                        isActive
                          ? `skeuo-card-active ${highlightTheme.surfaceClasses}`
                          : isInLineage
                          ? 'skeuo-card-lineage border-amber-500/60 dark:border-amber-500/50'
                          : 'border-stone-200/90 dark:border-zinc-800/90 hover:border-stone-300 dark:hover:border-zinc-700'
                      }`}
                    >
                      {isEditingThis ? (
                        <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitInlineEdit();
                              if (e.key === 'Escape') setEditingNodeId(null);
                            }}
                            autoFocus
                            className="skeuo-recessed w-full px-2 py-1 text-xs font-semibold text-stone-900 dark:text-zinc-100 rounded-[4px] bg-white dark:bg-zinc-900 border border-amber-500 focus:outline-none"
                          />
                          <input
                            type="text"
                            value={editDescription}
                            onChange={(e) => setEditDescription(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitInlineEdit();
                              if (e.key === 'Escape') setEditingNodeId(null);
                            }}
                            placeholder="Description / Subtitle"
                            className="skeuo-recessed w-full px-2 py-1 text-xs text-stone-800 dark:text-zinc-200 rounded-[4px] bg-white dark:bg-zinc-900 border border-stone-300 dark:border-zinc-700 focus:outline-none"
                          />
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingNodeId(null)}
                              className="px-2 py-0.5 text-[11px] text-stone-500 hover:text-stone-800"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={commitInlineEdit}
                              className="skeuo-btn-primary px-2.5 py-0.5 text-[11px] font-semibold text-white rounded-[4px]"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {/* Top Row: Icon + Filename + Chevron/Action */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5 min-w-0">
                              {item.type === 'folder' ? (
                                isInLineage ? (
                                  <FolderOpen className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                ) : (
                                  <Folder className="w-4 h-4 text-stone-500 dark:text-zinc-400 shrink-0 mt-0.5" />
                                )
                              ) : (
                                <FileText
                                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                                    isCurrentlyOpenDoc
                                      ? 'text-amber-700 dark:text-amber-400'
                                      : 'text-stone-500 dark:text-zinc-400'
                                  }`}
                                />
                              )}

                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono text-xs font-semibold text-stone-900 dark:text-zinc-100 truncate">
                                    {item.name}
                                  </span>
                                  {item.id === 'doc-living-spec' && (
                                    <span className="text-[10px] font-mono text-amber-700 dark:text-amber-400 shrink-0">
                                      · Living Spec
                                    </span>
                                  )}
                                </div>

                                {item.description && (
                                  <p className="mt-0.5 text-xs text-stone-600 dark:text-zinc-400 line-clamp-2 leading-snug">
                                    {item.description}
                                  </p>
                                )}
                              </div>
                            </div>

                            {item.type === 'folder' ? (
                              <ChevronRight
                                className={`w-4 h-4 shrink-0 mt-0.5 transition-transform ${
                                  isInLineage
                                    ? 'text-amber-600 dark:text-amber-400 translate-x-0.5'
                                    : 'text-stone-400 dark:text-zinc-600'
                                }`}
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenDocumentInOutliner(item.id);
                                }}
                                className="skeuo-btn shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-[4px] text-[11px] font-semibold bg-white dark:bg-zinc-800 text-stone-800 dark:text-zinc-200 border border-stone-300/90 dark:border-zinc-700 hover:border-amber-500 transition-colors cursor-pointer whitespace-nowrap"
                                title="Open this specification in the 2D Miller-Column Outliner"
                              >
                                <span>Open</span>
                                <ArrowRight className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                              </button>
                            )}
                          </div>

                          {/* Unboxed Metadata Row with middle-dot separators */}
                          <div className="mt-2.5 pt-2 border-t border-stone-200/70 dark:border-zinc-800/70 flex items-center justify-between gap-2 text-[11px] font-mono text-stone-500 dark:text-zinc-400 tabular-nums">
                            <div className="flex items-center gap-1.5 truncate">
                              {item.type === 'folder' ? (
                                <>
                                  <span>{metrics.documentCount} specs</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{metrics.cardCount} cards</span>
                                  <span aria-hidden="true">·</span>
                                  {metrics.tokensUsed > 0 ? (
                                    <span className="text-purple-700 dark:text-purple-300 font-semibold">
                                      {metrics.tokensUsed.toLocaleString()} tkn used
                                    </span>
                                  ) : (
                                    <span>{metrics.tokenEstimate.toLocaleString()} tkn</span>
                                  )}
                                </>
                              ) : (
                                <>
                                  <span>{metrics.cardCount} cards</span>
                                  <span aria-hidden="true">·</span>
                                  {metrics.tokensUsed > 0 ? (
                                    <span className="text-purple-700 dark:text-purple-300 font-semibold">
                                      {metrics.tokensUsed.toLocaleString()} tkn used
                                    </span>
                                  ) : (
                                    <span>{metrics.tokenEstimate.toLocaleString()} tkn</span>
                                  )}
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {item.document?.mode === 'agentic' ? 'Agentic' : 'Plain'}
                                  </span>
                                  {hasBoundNativeFileHandle(item.id) && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="text-emerald-700 dark:text-emerald-400">
                                        Disk Linked
                                      </span>
                                    </>
                                  )}
                                </>
                              )}
                            </div>

                            {/* Action Toolbar on Hover / Active */}
                            {!readOnly && (
                              <div
                                className={`flex items-center gap-0.5 shrink-0 ${
                                  isActive
                                    ? 'opacity-100'
                                    : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                                } transition-opacity`}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => startInlineEdit(item.id)}
                                  className="p-1 rounded hover:bg-stone-200/80 dark:hover:bg-zinc-800 text-stone-500 hover:text-stone-900 dark:hover:text-zinc-200"
                                  title="Rename"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => onReorderNode(item.id, 'up')}
                                  className="p-1 rounded hover:bg-stone-200/80 dark:hover:bg-zinc-800 text-stone-500 hover:text-stone-900 dark:hover:text-zinc-200 disabled:opacity-30"
                                  title="Move Up"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === col.items.length - 1}
                                  onClick={() => onReorderNode(item.id, 'down')}
                                  className="p-1 rounded hover:bg-stone-200/80 dark:hover:bg-zinc-800 text-stone-500 hover:text-stone-900 dark:hover:text-zinc-200 disabled:opacity-30"
                                  title="Move Down"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setMovingNodeId(isMovingThis ? null : item.id)
                                  }
                                  className="p-1 rounded hover:bg-stone-200/80 dark:hover:bg-zinc-800 text-stone-500 hover:text-stone-900 dark:hover:text-zinc-200"
                                  title="Move to another folder"
                                >
                                  <MoveRight className="w-3 h-3" />
                                </button>
                                {item.type === 'document' && (
                                  <button
                                    type="button"
                                    onClick={() => onDuplicateDocument(item.id)}
                                    className="p-1 rounded hover:bg-stone-200/80 dark:hover:bg-zinc-800 text-stone-500 hover:text-stone-900 dark:hover:text-zinc-200"
                                    title="Duplicate Specification"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onDeleteNode(item.id)}
                                  className="p-1 rounded hover:bg-rose-500/15 text-stone-400 hover:text-rose-600 dark:hover:text-rose-400"
                                  title="Delete"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Inline Move-To-Folder Selector */}
                          {isMovingThis && (
                            <div
                              className="mt-2 pt-2 border-t border-stone-200 dark:border-zinc-800 flex items-center gap-1.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <select
                                defaultValue={item.parentId ?? PROJECT_ROOT_ID}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  onMoveNode(
                                    item.id,
                                    val === PROJECT_ROOT_ID ? null : val
                                  );
                                  setMovingNodeId(null);
                                }}
                                className="skeuo-recessed flex-1 px-2 py-1 text-[11px] font-mono text-stone-900 dark:text-zinc-100 rounded bg-white dark:bg-zinc-900 border border-stone-300 dark:border-zinc-700"
                              >
                                <option value={PROJECT_ROOT_ID}>/ (Project Root)</option>
                                {allFolders
                                  .filter((f) => f.id !== item.id)
                                  .map((f) => (
                                    <option key={f.id} value={f.id}>
                                      /{getProjectNodePathString(f.id, workspace.nodes)}
                                    </option>
                                  ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => setMovingNodeId(null)}
                                className="px-2 py-1 text-[11px] text-stone-500 hover:text-stone-800"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ))}

        {/* RIGHTMOST MILLER COLUMN: LIVE SPECIFICATION OUTLINE PREVIEW & LAUNCHER */}
        {previewDocumentNode && previewDocumentNode.document && (
          <div className="w-[380px] shrink-0 flex flex-col">
            <div className="project-column-label mb-2.5 px-1 flex items-center justify-between text-[11px] font-mono text-stone-500 dark:text-zinc-400">
              <span className="truncate">
                Specification Outline · {previewDocumentNode.name}
              </span>
              <span className="tabular-nums">
                {Object.keys(previewDocumentNode.document.cards).length} cards
              </span>
            </div>

            <div className="skeuo-column-well rounded-[8px] p-3 space-y-3 border border-stone-300/80 dark:border-zinc-800">
              {/* Document Summary & Launch Header Card */}
              <div className="skeuo-card rounded-[6px] p-4 border border-stone-300 dark:border-zinc-700">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-stone-500 dark:text-zinc-400">
                  <span className="truncate">
                    /{getProjectNodePathString(previewDocumentNode.id, workspace.nodes)}
                  </span>
                  <span className="inline-flex items-center gap-1 shrink-0">
                    {previewDocumentNode.document.mode === 'agentic' ? (
                      <>
                        <Sparkles className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                        <span>Agentic</span>
                      </>
                    ) : (
                      <>
                        <Feather className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                        <span>Plain</span>
                      </>
                    )}
                  </span>
                </div>

                <h3 className="mt-1.5 text-sm font-bold text-stone-900 dark:text-zinc-100 leading-snug">
                  {previewDocumentNode.document.title}
                </h3>

                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenDocumentInOutliner(previewDocumentNode.id)}
                    className="skeuo-btn-primary flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[5px] text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Open in Miller Outliner</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onNativeSaveDocument(previewDocumentNode.id, false)}
                    className="skeuo-btn inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-[5px] text-xs font-medium bg-white dark:bg-zinc-800 text-stone-700 dark:text-zinc-200 border border-stone-300 dark:border-zinc-700 cursor-pointer whitespace-nowrap"
                    title="Save or export this specification (.md) via Native File Picker"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Save .md</span>
                  </button>

                  {platformCaps.supportsMobileShareSheet && (
                    <button
                      type="button"
                      onClick={() => onNativeSaveDocument(previewDocumentNode.id, true)}
                      className="skeuo-btn inline-flex items-center justify-center p-2 rounded-[5px] text-xs font-medium bg-white dark:bg-zinc-800 text-stone-700 dark:text-zinc-200 border border-stone-300 dark:border-zinc-700 cursor-pointer"
                      title="Share .md file via Native Mobile Share Sheet"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Root Specification Cards List — Clicking any card jumps straight into the outliner at that card */}
              <div className="space-y-1.5">
                <div className="px-1 text-[11px] font-mono text-stone-500 dark:text-zinc-400">
                  Top-Level Specification Sections (Click to jump to card)
                </div>
                {getRootCards(previewDocumentNode.document.cards).map((rootCard: CardNode) => {
                  const childCards = getChildren(
                    rootCard.id,
                    previewDocumentNode.document!.cards
                  );
                  return (
                    <button
                      key={rootCard.id}
                      type="button"
                      onClick={() =>
                        onOpenDocumentInOutliner(previewDocumentNode.id, rootCard.id)
                      }
                      className="skeuo-card w-full text-left rounded-[5px] p-3 border border-stone-200/90 dark:border-zinc-800 hover:border-amber-500/80 transition-all cursor-pointer group"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-stone-900 dark:text-zinc-100 group-hover:text-amber-800 dark:group-hover:text-amber-300 leading-snug">
                          {rootCard.title}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-amber-600 shrink-0 mt-0.5 transition-transform group-hover:translate-x-0.5" />
                      </div>
                      {rootCard.body && (
                        <p className="mt-1 text-[11px] text-stone-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                          {rootCard.body.replace(/\[\[#([^|\]]+)(?:\|([^\]]+))?\]\]/g, '$2$1')}
                        </p>
                      )}
                      <div className="mt-2 flex items-center gap-2 text-[10px] font-mono text-stone-400 dark:text-zinc-500 tabular-nums">
                        <span>#{rootCard.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>{childCards.length} sub-cards</span>
                        <span aria-hidden="true">·</span>
                        <span>{rootCard.status}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Inline Modal for Creating a New Folder or Specification Document */}
      {creatingInParentId !== undefined && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={() => setCreatingInParentId(undefined)}
        >
          <form
            onSubmit={handleConfirmCreate}
            onClick={(e) => e.stopPropagation()}
            className="skeuo-card w-full max-w-md rounded-[8px] p-5 border border-stone-300 dark:border-zinc-700 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-stone-900 dark:text-zinc-100">
                {creatingType === 'folder'
                  ? 'Create Specification Folder'
                  : 'Create Specification Document (.md)'}
              </h3>
              <span className="text-[11px] font-mono text-stone-500 dark:text-zinc-400">
                {creatingInParentId
                  ? `/${getProjectNodePathString(creatingInParentId, workspace.nodes)}`
                  : '/ (Project Root)'}
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-zinc-300 mb-1">
                  {creatingType === 'folder' ? 'Folder Name' : 'File Name (.md)'}
                </label>
                <input
                  type="text"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  autoFocus
                  required
                  className="skeuo-recessed w-full px-3 py-1.5 text-xs font-mono text-stone-900 dark:text-zinc-100 rounded-[4px] bg-white dark:bg-zinc-900 border border-stone-300 dark:border-zinc-700 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-zinc-300 mb-1">
                  {creatingType === 'folder' ? 'Directory Description' : 'Specification Title'}
                </label>
                <input
                  type="text"
                  value={newItemSubtitle}
                  onChange={(e) => setNewItemSubtitle(e.target.value)}
                  className="skeuo-recessed w-full px-3 py-1.5 text-xs text-stone-900 dark:text-zinc-100 rounded-[4px] bg-white dark:bg-zinc-900 border border-stone-300 dark:border-zinc-700 focus:border-amber-500 focus:outline-none"
                />
              </div>

              {creatingType === 'document' && (
                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-zinc-300 mb-1">
                    Default Document Mode
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setNewItemMode('plain')}
                      className={`px-3 py-1.5 rounded-[4px] text-xs font-medium border cursor-pointer ${
                        newItemMode === 'plain'
                          ? 'bg-amber-500/15 border-amber-600 text-amber-900 dark:text-amber-200 font-semibold'
                          : 'border-stone-300 dark:border-zinc-700 text-stone-600 dark:text-zinc-400'
                      }`}
                    >
                      Plain Outliner
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewItemMode('agentic')}
                      className={`px-3 py-1.5 rounded-[4px] text-xs font-medium border cursor-pointer ${
                        newItemMode === 'agentic'
                          ? 'bg-purple-500/15 border-purple-600 text-purple-900 dark:text-purple-200 font-semibold'
                          : 'border-stone-300 dark:border-zinc-700 text-stone-600 dark:text-zinc-400'
                      }`}
                    >
                      Agentic Slice Mode
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setCreatingInParentId(undefined)}
                className="px-3 py-1.5 text-xs font-medium text-stone-600 dark:text-zinc-400 hover:text-stone-900 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="skeuo-btn-primary px-4 py-1.5 rounded-[5px] text-xs font-semibold text-white cursor-pointer"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
