/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useMachine } from '@xstate/react';
import { workspaceMachine } from './machines/workspaceMachine';
import { usePreferences } from './features/theme';
import {
  Header,
  WorkspaceSidebar,
  SidebarDocumentSummary,
  DocumentSearchModal,
} from './features/navigation';
import { AncestorBreadcrumb, MillerCanvas } from './features/outliner';
import { ProjectMillerExplorer } from './features/files';
import { ContextSliceDrawer } from './features/inspector';
import { MarkdownImportModal } from './features/markdown-sync';
import { DecomposeModal } from './features/agentic';
import { StorybookWorkbench } from './features/storybook';
import { computeBacklinks, treeToMarkdown } from './lib/markdownEngine';
import { DocumentSearchResult } from './lib/searchEngine';
import { createDefaultStorageAdapter } from './lib/storageAdapter';
import {
  computeProjectNodeMetrics,
  createProjectDocument,
  createProjectFolder,
  deleteProjectNode,
  duplicateProjectDocument,
  getProjectNodeLineage,
  getProjectNodePathString,
  importPickedFilesIntoWorkspace,
  moveProjectNode,
  renameProjectNode,
  reorderProjectNode,
} from './lib/projectWorkspace';
import {
  pickMarkdownDirectoryNatively,
  pickMarkdownFilesNatively,
  saveMarkdownFileNatively,
} from './lib/nativeFilePicker';
import {
  CardNode,
  CardRole,
  DocumentMode,
  DocumentState,
  PROJECT_ROOT_ID,
  ProjectWorkspaceState,
  WorkspaceViewMode,
} from './types';

const storage = createDefaultStorageAdapter();

export default function App() {
  const [state, send] = useMachine(workspaceMachine);
  const {
    doc,
    projectWorkspace,
    activeCardId,
    editingDraft,
    inspectingTab,
    inspectingScope,
    focusBranchOnly,
    past,
    future,
  } = state.context;

  // Modern encapsulated preferences state machine hook
  const {
    canvasTheme,
    effectiveTheme,
    activeHighlightStyle,
    readOnly,
    setTheme,
    setActiveHighlightStyle,
    toggleReadOnly,
  } = usePreferences();

  const [isRawMdModalOpen, setIsRawMdModalOpen] = useState(false);
  const [isOptionsModalOpen, setIsOptionsModalOpen] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [decomposeTargetCard, setDecomposeTargetCard] = useState<CardNode | null>(null);

  // Hydrate saved Project Workspace into workspaceMachine on startup
  useEffect(() => {
    const loadWorkspace = async () => {
      if (storage.loadProjectWorkspace) {
        const loadedWs = await storage.loadProjectWorkspace();
        send({ type: 'HYDRATE_PROJECT_WORKSPACE', workspace: loadedWs });
      } else {
        const savedDoc = await storage.loadDocument();
        if (savedDoc && savedDoc.cards && Object.keys(savedDoc.cards).length > 0) {
          send({ type: 'LOAD_DOCUMENT', doc: savedDoc });
        }
      }
    };
    loadWorkspace();
  }, [send]);

  // Unified ProjectWorkspace mutation helper routed through workspaceMachine
  const updateProjectWorkspace = useCallback(
    (
      updater: (prev: ProjectWorkspaceState) => ProjectWorkspaceState,
      loadOpenDoc = false
    ) => {
      send({ type: 'UPDATE_PROJECT_WORKSPACE', updater, loadOpenDoc });
    },
    [send]
  );

  // Determine current active interaction state
  const isEditing = state.matches({ interaction: 'editingCard' });
  const isInspecting = state.matches({ interaction: 'inspectingSlice' });

  const handleToggleReadOnly = useCallback(() => {
    if (!readOnly && isEditing) {
      send({ type: 'COMMIT_DRAFT' });
    }
    toggleReadOnly();
  }, [readOnly, isEditing, send, toggleReadOnly]);

  // Switch between Project Miller Overview and Active Document Outliner
  const handleChangeWorkspaceView = useCallback(
    (view: WorkspaceViewMode) => {
      if (isEditing) {
        send({ type: 'COMMIT_DRAFT' });
      }
      send({ type: 'SET_WORKSPACE_VIEW', view });
    },
    [isEditing, send]
  );

  // Open a specific document node in the Miller-Column Card Outliner
  const handleOpenDocumentInOutliner = useCallback(
    (docNodeId: string, initialCardId?: string) => {
      send({ type: 'OPEN_PROJECT_DOCUMENT', docNodeId, initialCardId });
    },
    [send]
  );

  // Navigate to a section selected from DocumentSearchModal
  const handleSelectSearchResult = useCallback(
    (result: DocumentSearchResult, openSliceDrawer = false) => {
      if (isEditing) {
        send({ type: 'COMMIT_DRAFT' });
      }

      const targetDocNodeId = result.documentNodeId || projectWorkspace.openDocumentNodeId;
      const isDifferentDoc = targetDocNodeId !== projectWorkspace.openDocumentNodeId;

      if (isDifferentDoc) {
        handleOpenDocumentInOutliner(targetDocNodeId, result.cardId);
      } else {
        if (projectWorkspace.activeView !== 'document') {
          send({ type: 'SET_WORKSPACE_VIEW', view: 'document' });
        }
        send({ type: 'SELECT_CARD', cardId: result.cardId });
      }

      if (openSliceDrawer) {
        send({
          type: 'OPEN_INSPECT_SLICE',
          cardId: result.cardId,
          tab: doc.mode === 'agentic' ? 'agent' : 'xml',
          scope: 'active',
        });
      }
    },
    [
      isEditing,
      send,
      projectWorkspace.openDocumentNodeId,
      projectWorkspace.activeView,
      handleOpenDocumentInOutliner,
      doc.mode,
    ]
  );

  // Global keyboard shortcut for Document & Workspace Search (Mod+K or '/')
  useEffect(() => {
    const handleGlobalSearchKeyDown = (e: KeyboardEvent) => {
      // Mod+K (Cmd+K / Ctrl+K) toggles search from anywhere
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setIsSearchModalOpen((prev) => !prev);
        return;
      }

      // '/' opens search when not typing in an input/textarea or editing a card
      if (
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !isEditing &&
        !isSearchModalOpen &&
        !isRawMdModalOpen &&
        !isOptionsModalOpen &&
        !decomposeTargetCard
      ) {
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
        e.preventDefault();
        setIsSearchModalOpen(true);
      }
    };

    window.addEventListener('keydown', handleGlobalSearchKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalSearchKeyDown);
  }, [
    isEditing,
    isSearchModalOpen,
    isRawMdModalOpen,
    isOptionsModalOpen,
    decomposeTargetCard,
  ]);

  // Native Desktop & Mobile File Picker: Open one or more .md files into target folder
  const handleNativeOpenFiles = useCallback(
    async (targetFolderId: string | null) => {
      const picked = await pickMarkdownFilesNatively({ multiple: true });
      if (picked.length === 0) return;

      updateProjectWorkspace(
        (prev) => importPickedFilesIntoWorkspace(prev, targetFolderId, picked),
        true
      );
    },
    [updateProjectWorkspace]
  );

  // Native Desktop & Mobile Directory Picker: Mount an entire folder tree of .md files
  const handleNativeMountDirectory = useCallback(
    async (targetFolderId: string | null) => {
      const picked = await pickMarkdownDirectoryNatively();
      if (picked.length === 0) return;

      updateProjectWorkspace(
        (prev) => importPickedFilesIntoWorkspace(prev, targetFolderId, picked),
        true
      );
    },
    [updateProjectWorkspace]
  );

  // Native Save / Mobile Share for any specification document
  const handleNativeSaveDocument = useCallback(
    async (docNodeId: string, preferMobileShare = false) => {
      const node = projectWorkspace.nodes[docNodeId];
      if (!node || node.type !== 'document' || !node.document) return;
      const mdContent = treeToMarkdown(node.document);
      await saveMarkdownFileNatively({
        nodeId: node.id,
        filename: node.name,
        content: mdContent,
        preferMobileShare,
      });
    },
    [projectWorkspace.nodes]
  );

  // Determine sync state
  const isSaving = state.matches({ documentSync: 'saving' });
  const isDirty = state.matches({ documentSync: 'dirty' });
  const saveStatus = isSaving ? 'saving' : isDirty ? 'dirty' : 'clean';

  // Compute backlinks
  const backlinksMap = useMemo(() => {
    return computeBacklinks(doc.cards);
  }, [doc.cards]);

  // Active file path & folder breadcrumb segments
  const activeFilePath = useMemo(() => {
    return getProjectNodePathString(
      projectWorkspace.openDocumentNodeId,
      projectWorkspace.nodes
    );
  }, [projectWorkspace.openDocumentNodeId, projectWorkspace.nodes]);

  const projectFolderSegments = useMemo(() => {
    const lineage = getProjectNodeLineage(
      projectWorkspace.openDocumentNodeId,
      projectWorkspace.nodes
    );
    return lineage
      .map((id) => projectWorkspace.nodes[id])
      .filter((n): n is NonNullable<typeof n> => !!n && n.type === 'folder')
      .map((f) => ({ id: f.id, name: f.name }));
  }, [projectWorkspace.openDocumentNodeId, projectWorkspace.nodes]);

  const totalProjectDocs = useMemo(() => {
    return computeProjectNodeMetrics(PROJECT_ROOT_ID, projectWorkspace.nodes).documentCount;
  }, [projectWorkspace.nodes]);

  const sidebarDocuments = useMemo<SidebarDocumentSummary[]>(() => {
    const list: SidebarDocumentSummary[] = [];
    const visit = (folderId: string | null) => {
      const children = Object.values(projectWorkspace.nodes)
        .filter((n) => n.parentId === folderId)
        .sort((a, b) => a.order - b.order);
      for (const child of children) {
        if (child.type === 'document' && child.document) {
          list.push({
            id: child.id,
            name: child.name,
            title: child.document.title,
            path: getProjectNodePathString(child.id, projectWorkspace.nodes),
            mode: child.document.mode,
          });
        } else if (child.type === 'folder') {
          visit(child.id);
        }
      }
    };
    visit(null);
    return list;
  }, [projectWorkspace.nodes]);

  // Export full active document as markdown file via native bridge
  const handleExportMarkdown = useCallback(() => {
    const mdContent = treeToMarkdown(doc);
    const openNode = projectWorkspace.nodes[projectWorkspace.openDocumentNodeId];
    const filename =
      openNode?.name || `${doc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    saveMarkdownFileNatively({
      nodeId: openNode?.id,
      filename,
      content: mdContent,
    });
  }, [doc, projectWorkspace.nodes, projectWorkspace.openDocumentNodeId]);

  // Reset entire project workspace and active document to sample
  const handleResetWorkspaceToSample = useCallback(() => {
    send({ type: 'RESET_TO_SAMPLE' });
  }, [send]);

  return (
    <div
      className={`flex flex-col h-screen w-screen overflow-hidden font-sans transition-colors ${
        effectiveTheme === 'ocean'
          ? 'theme-ocean bg-[#1b74b3]'
          : effectiveTheme === 'dark'
          ? 'theme-dark bg-zinc-950 text-zinc-100'
          : effectiveTheme === 'solarized-dark'
          ? 'theme-solarized-dark bg-[#002b36] text-[#839496]'
          : effectiveTheme === 'solarized-light'
          ? 'theme-solarized-light bg-[#fdf6e3] text-[#657b83]'
          : 'theme-paper bg-[#f8f6f0] text-stone-900'
      }`}
    >
      {/* 1. Uncluttered 3-Zone Top Header Bar */}
      <Header
        documentTitle={doc.title}
        documentMode={doc.mode}
        workspaceView={projectWorkspace.activeView}
        activeFilePath={activeFilePath}
        documentCount={totalProjectDocs}
        onChangeWorkspaceView={handleChangeWorkspaceView}
        readOnly={readOnly}
        onToggleReadOnly={handleToggleReadOnly}
        canvasTheme={canvasTheme}
        onChangeCanvasTheme={setTheme}
        activeHighlightStyle={activeHighlightStyle}
        onChangeActiveHighlightStyle={setActiveHighlightStyle}
        onUpdateTitle={(title: string) => send({ type: 'SET_DOCUMENT_TITLE', title })}
        onToggleMode={(mode: DocumentMode) => {
          send({ type: 'SET_DOCUMENT_MODE', mode });
        }}
        onOpenInspectSlice={(scope?: 'active' | 'all') =>
          send({
            type: 'OPEN_INSPECT_SLICE',
            tab: doc.mode === 'agentic' ? 'agent' : 'xml',
            scope,
          })
        }
        onOpenSearch={() => setIsSearchModalOpen(true)}
        onOpenRawMdModal={() => setIsRawMdModalOpen(true)}
        onExportMarkdown={handleExportMarkdown}
        onResetSample={handleResetWorkspaceToSample}
        saveStatus={saveStatus}
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
        isOptionsOpen={isOptionsModalOpen}
        onOptionsOpenChange={setIsOptionsModalOpen}
      />

      {/* 2. Main Workspace Body: Left Grouped Navigation Sidebar + Active Canvas */}
      <div className="flex-1 flex min-h-0 overflow-hidden pb-12 md:pb-0">
        <WorkspaceSidebar
          workspaceView={projectWorkspace.activeView}
          onChangeWorkspaceView={handleChangeWorkspaceView}
          documentMode={doc.mode}
          onToggleMode={(mode: DocumentMode) => send({ type: 'SET_DOCUMENT_MODE', mode })}
          readOnly={readOnly}
          onToggleReadOnly={handleToggleReadOnly}
          canvasTheme={canvasTheme}
          documentCount={totalProjectDocs}
          documents={sidebarDocuments}
          openDocumentNodeId={projectWorkspace.openDocumentNodeId}
          onSelectDocument={(docNodeId) => handleOpenDocumentInOutliner(docNodeId)}
          onOpenInspectSlice={(scope?: 'active' | 'all') =>
            send({
              type: 'OPEN_INSPECT_SLICE',
              tab: doc.mode === 'agentic' ? 'agent' : 'xml',
              scope,
            })
          }
          onOpenSearch={() => setIsSearchModalOpen(true)}
          onNativeOpenFiles={() => handleNativeOpenFiles(null)}
          onNativeMountDirectory={() => handleNativeMountDirectory(null)}
          onOpenRawMdModal={() => setIsRawMdModalOpen(true)}
          onExportMarkdown={handleExportMarkdown}
          onOpenOptionsModal={() => setIsOptionsModalOpen(true)}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapsed={() => setIsSidebarCollapsed((prev) => !prev)}
        />

        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {projectWorkspace.activeView === 'project' ? (
            /* 2A. Top-Level Miller-Column Project & Specification File Organization UI */
            <ProjectMillerExplorer
              workspace={projectWorkspace}
              activeHighlightStyle={activeHighlightStyle}
              readOnly={readOnly}
              onSelectNode={(nodeId) =>
                updateProjectWorkspace((prev) => ({ ...prev, activeNodeId: nodeId }))
              }
              onOpenDocumentInOutliner={handleOpenDocumentInOutliner}
              onCreateFolder={(parentId, name, description) =>
                updateProjectWorkspace((prev) =>
                  createProjectFolder(prev, parentId, name, description)
                )
              }
              onCreateDocument={(parentId, filename, title, mode) =>
                updateProjectWorkspace(
                  (prev) => createProjectDocument(prev, parentId, filename, title, mode),
                  true
                )
              }
              onRenameNode={(nodeId, newName, newDescription) =>
                updateProjectWorkspace((prev) =>
                  renameProjectNode(prev, nodeId, newName, newDescription)
                )
              }
              onMoveNode={(nodeId, targetFolderId) =>
                updateProjectWorkspace((prev) => moveProjectNode(prev, nodeId, targetFolderId))
              }
              onReorderNode={(nodeId, direction) =>
                updateProjectWorkspace((prev) => reorderProjectNode(prev, nodeId, direction))
              }
              onDuplicateDocument={(nodeId) =>
                updateProjectWorkspace((prev) => duplicateProjectDocument(prev, nodeId))
              }
              onDeleteNode={(nodeId) =>
                updateProjectWorkspace((prev) => deleteProjectNode(prev, nodeId), true)
              }
              onNativeOpenFiles={handleNativeOpenFiles}
              onNativeMountDirectory={handleNativeMountDirectory}
              onNativeSaveDocument={handleNativeSaveDocument}
              onResetWorkspaceToSample={handleResetWorkspaceToSample}
            />
          ) : projectWorkspace.activeView === 'storybook' ? (
            /* 2B. Interactive ShadCN UI Component Library & Storybook Workbench */
            <StorybookWorkbench
              canvasTheme={canvasTheme}
              onChangeCanvasTheme={setTheme}
              onReturnToOutliner={() => handleChangeWorkspaceView('document')}
            />
          ) : (
            /* 2C. Active Specification Document Outliner (Breadcrumb + 2D Miller Columns) */
            <>
              <AncestorBreadcrumb
                activeCardId={activeCardId}
                documentTitle={doc.title}
                documentMode={doc.mode}
                readOnly={readOnly}
                cards={doc.cards}
                sliceSessions={doc.sliceSessions}
                projectFolderSegments={projectFolderSegments}
                onNavigateToProjectNode={(folderId) => {
                  updateProjectWorkspace((prev) => ({
                    ...prev,
                    activeView: 'project',
                    activeNodeId: folderId || prev.openDocumentNodeId,
                  }));
                }}
                onSelectCard={(cardId: string) => send({ type: 'SELECT_CARD', cardId })}
                onOpenSliceWorkspace={(tab) =>
                  send({
                    type: 'OPEN_INSPECT_SLICE',
                    tab: tab || 'agent',
                  })
                }
                activeHighlightStyle={activeHighlightStyle}
                focusBranchOnly={focusBranchOnly}
                onToggleFocusBranchOnly={() => send({ type: 'TOGGLE_FOCUS_BRANCH_ONLY' })}
                canUndo={past.length > 0}
                canRedo={future.length > 0}
                onUndo={() => send({ type: 'UNDO' })}
                onRedo={() => send({ type: 'REDO' })}
              />

              <MillerCanvas
                documentTitle={doc.title}
                cards={doc.cards}
                sliceSessions={doc.sliceSessions}
                activeCardId={activeCardId}
                editingCardId={isEditing && !readOnly ? editingDraft?.id || activeCardId : null}
                draftState={editingDraft}
                documentMode={doc.mode}
                readOnly={readOnly}
                activeHighlightStyle={activeHighlightStyle}
                focusBranchOnly={focusBranchOnly}
                backlinksMap={backlinksMap}
                onSelectCard={(cardId: string) => send({ type: 'SELECT_CARD', cardId })}
                onStartEditing={(cardId?: string) => send({ type: 'START_EDITING', cardId })}
                onCommitEditing={() => send({ type: 'COMMIT_DRAFT' })}
                onCancelEditing={() => send({ type: 'CANCEL_DRAFT' })}
                onUpdateDraft={(updates) => send({ type: 'UPDATE_DRAFT', ...updates })}
                onAddChild={(parentCardId: string) => send({ type: 'CREATE_CHILD', parentCardId })}
                onAddSibling={(belowCardId: string) => send({ type: 'CREATE_SIBLING', belowCardId })}
                onDeleteCard={(cardId: string) => send({ type: 'DELETE_CARD', cardId })}
                onMoveCardOrder={(cardId: string, direction: 'up' | 'down') =>
                  send({ type: 'MOVE_CARD_ORDER', cardId, direction })
                }
                onIndentCard={(cardId: string) => send({ type: 'INDENT_CARD', cardId })}
                onOutdentCard={(cardId: string) => send({ type: 'OUTDENT_CARD', cardId })}
                onSplitCard={(params) => send({ type: 'SPLIT_CARD', ...params })}
                onMergeWithPrevious={(cardId: string) =>
                  send({ type: 'MERGE_WITH_PREVIOUS', cardId })
                }
                onUndo={() => send({ type: 'UNDO' })}
                onRedo={() => send({ type: 'REDO' })}
                onToggleFocusBranchOnly={() => send({ type: 'TOGGLE_FOCUS_BRANCH_ONLY' })}
                onFollowLink={(cardId: string) => send({ type: 'FOLLOW_LINK', cardId })}
                onOpenDecompose={(card: CardNode) => setDecomposeTargetCard(card)}
                onOpenInspectSlice={(scope?: 'active' | 'all') =>
                  send({
                    type: 'OPEN_INSPECT_SLICE',
                    tab: doc.mode === 'agentic' ? 'agent' : 'xml',
                    scope,
                  })
                }
                onOpenSliceWorkspace={(cardId, tab) =>
                  send({
                    type: 'OPEN_INSPECT_SLICE',
                    cardId,
                    tab: tab || 'agent',
                    scope: cardId === '__doc_root__' ? 'all' : 'active',
                  })
                }
                onNavUp={() => send({ type: 'NAV_UP' })}
                onNavDown={() => send({ type: 'NAV_DOWN' })}
                onNavLeft={() => send({ type: 'NAV_LEFT' })}
                onNavRight={() => send({ type: 'NAV_RIGHT' })}
              />
            </>
          )}
        </div>
      </div>

      {/* 4. Slide-Over Context Slice & Agent Worktree Studio */}
      <ContextSliceDrawer
        isOpen={isInspecting}
        onClose={() => send({ type: 'CLOSE_INSPECT_SLICE' })}
        activeCardId={activeCardId}
        doc={doc}
        initialTab={inspectingTab}
        initialScope={inspectingScope || 'active'}
        onTabChange={(tab) => send({ type: 'SET_INSPECT_TAB', tab })}
        onScopeChange={(scope) => send({ type: 'SET_INSPECT_SCOPE', scope })}
        onSelectCard={(cardId) => send({ type: 'SELECT_CARD', cardId })}
        onUpsertSliceSession={(sliceCardId, session) =>
          send({ type: 'UPSERT_SLICE_SESSION', sliceCardId, session })
        }
        onApplySliceMutation={(sliceCardId, messageId, mutationId) =>
          send({ type: 'APPLY_SLICE_MUTATION', sliceCardId, messageId, mutationId })
        }
        onApplyAllSliceMutations={(sliceCardId, messageId) =>
          send({ type: 'APPLY_ALL_SLICE_MUTATIONS', sliceCardId, messageId })
        }
        onReviewSliceDiff={(sliceCardId, messageId, diffId, reviewState) =>
          send({
            type: 'REVIEW_SLICE_DIFF',
            sliceCardId,
            messageId,
            diffId,
            reviewState,
          })
        }
        onUpdateSliceStatus={(sliceCardId, status) =>
          send({ type: 'UPDATE_SLICE_STATUS', sliceCardId, status })
        }
      />

      {/* 5. Raw Markdown Bi-Directional Sync Modal */}
      <MarkdownImportModal
        isOpen={isRawMdModalOpen}
        onClose={() => setIsRawMdModalOpen(false)}
        currentDoc={doc}
        onApplyMarkdown={(newDoc: DocumentState) => {
          send({ type: 'LOAD_DOCUMENT', doc: newDoc });
        }}
      />

      {/* 6. Phase 2 Agentic Decompose Modal */}
      {decomposeTargetCard && (
        <DecomposeModal
          isOpen={!!decomposeTargetCard}
          onClose={() => setDecomposeTargetCard(null)}
          targetCard={decomposeTargetCard}
          allCards={doc.cards}
          onApplySubCards={(subCards: Array<{ title: string; body: string; role: CardRole }>) => {
            send({
              type: 'DECOMPOSE_APPLY',
              parentId: decomposeTargetCard.id,
              subCards,
            });
          }}
        />
      )}

      {/* 7. Document & Project Section Search Modal (⌘K / Ctrl+K or /) */}
      <DocumentSearchModal
        isOpen={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
        activeDocument={doc}
        activeCardId={activeCardId}
        projectWorkspace={projectWorkspace}
        onSelectResult={handleSelectSearchResult}
      />
    </div>
  );
}

