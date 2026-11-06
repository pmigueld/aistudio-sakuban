import {
  DocumentMode,
  DocumentState,
  NativePickedFile,
  PROJECT_ROOT_ID,
  ProjectFileNode,
  ProjectWorkspaceState,
} from '../types';
import { calculateBranchTokens } from './contextCompiler';
import { generateSlug, markdownToTree } from './markdownEngine';
import { getSampleDocument } from './sampleDocument';
import { computeSliceSessionSummary } from './sliceSessionEngine';

export const PROJECT_WORKSPACE_VERSION = 1;

const WORKSPACE_MACHINE_SPEC_MD = `---
title: "XState v5 Workspace Statechart Specification"
mode: "agentic"
---

# 1. Parallel Statechart Topology <!-- card:id="ws-topology" status="done" role="spec" -->
\`workspaceMachine\` (\`src/machines/workspaceMachine.ts\`) runs two orthogonal parallel regions: \`interaction\` and \`documentSync\`.
Cross-references [[#ws-draft-isolation|1.1 Draft Buffer Isolation]] and [[#ws-autosave|2. Debounced Persistence Region]].

## 1.1 Draft Buffer Isolation <!-- card:id="ws-draft-isolation" status="done" role="task" -->
Entering \`editingCard\` copies the target card into an isolated \`editingDraft\` object. \`CANCEL_DRAFT\` discards uncommitted edits and prunes empty newly created cards.

## 1.2 Fuzzy Link Autocomplete Substate <!-- card:id="ws-autocomplete" status="done" role="task" -->
Typing \`[[\` transitions from \`editingCard.typing\` to \`editingCard.linkAutocomplete\`, filtering all cards by slug and title.

# 2. Debounced Persistence Region <!-- card:id="ws-autosave" status="done" role="spec" -->
Every structural or content mutation transitions \`documentSync\` to \`dirty\`. After a 300ms quiet window, \`saving\` invokes \`StorageAdapter\` persistence and returns to \`clean\`.
`;

const MILLER_PHYSICS_SPEC_MD = `---
title: "2D Miller-Column Layout & Viewport Physics"
mode: "plain"
---

# 1. Dynamic Row Alignment Engine <!-- card:id="miller-alignment" status="done" role="spec" -->
\`useCanvasLayout.ts\` computes vertical \`colShift\` offsets for each column so active child groups remain centered relative to their parent card in the preceding column.

## 1.1 Cubic Bezier Lineage Splines <!-- card:id="bezier-splines" status="done" role="task" -->
SVG connectors link parent cards to their children, highlighting the active lineage path and explicit \`[[#id|Title]]\` context slice references.

## 1.2 Spacebar Pan & Smooth Auto-Centering <!-- card:id="viewport-centering" status="done" role="task" -->
Supports Spacebar + pointer drag panning across large trees and \`requestAnimationFrame\` viewport centering within a 20px deadzone.
`;

const CONTEXT_SLICER_RFC_MD = `---
title: "Deterministic Context Slice Compiler RFC"
mode: "agentic"
---

# 1. Sibling-Free Context Isolation <!-- card:id="slicer-isolation" status="done" role="context" -->
Traditional linear documents pollute LLM prompts with unrelated sibling sections. Sakuban compiles strictly \`Ancestor Lineage + Explicit Links + Target Card\`.
See [[#slicer-xml-schema|1.1 Agent Execution XML Schema]].

## 1.1 Agent Execution XML Schema <!-- card:id="slicer-xml-schema" status="done" role="spec" -->
Emits \`<execution_slice>\` with \`<project_context>\`, \`<target_card>\`, and \`<linked_references>\` wrapped in \`<![CDATA[...]]>\` blocks.

## 1.2 Full-Document Blueprint Compilation <!-- card:id="slicer-full-doc" status="done" role="task" -->
Selecting \`__doc_root__\` or \`All Cards\` compiles a depth-first numbered specification blueprint (\`1.1\`, \`1.2\`, \`2.1\`).
`;

const BIDIRECTIONAL_MD_SPEC = `---
title: "Bi-Directional CommonMark & Metadata AST"
mode: "plain"
---

# 1. Lossless ATX Heading Mapping <!-- card:id="md-atx-mapping" status="done" role="spec" -->
Maps \`#\` through \`######\` headings directly to Miller columns 1–6 while storing card \`id\`, \`status\`, and \`role\` in inline HTML comments.

## 1.1 O(N) Link Title Synchronizer <!-- card:id="md-link-renamer" status="done" role="task" -->
Renaming any card title automatically updates all \`[[#card-id|Old Title]]\` occurrences across the document.
`;

const SLICE_WORKTREE_SPEC_MD = `---
title: "Context-Slice Worktree Studio & Delta Protocol"
mode: "agentic"
---

# 1. Per-Slice Git Worktree Sessions <!-- card:id="worktree-sessions" status="done" role="spec" -->
Binds each Context Slice to an isolated \`delta/slice-<card-id>\` branch, multi-turn agent thread, commit log, and unified file diffs.

## 1.1 Interactive Unified Diff Review <!-- card:id="worktree-diff-review" status="done" role="task" -->
Engineers inspect \`@@ -a,b +c,d @@\` hunks per file and mark diffs as \`Approved\` or \`Changes Requested\` prior to merging the slice worktree.

## 1.2 Bi-Directional Spec Mutations <!-- card:id="worktree-spec-mutations" status="in-progress" role="spec" -->
Agents propose \`create_child\` and \`update_card\` mutations back to the Sakuban tree so implementation discoveries keep the specification living.
`;

const NATIVE_FILE_PICKERS_SPEC_MD = `---
title: "Native Desktop & Mobile File Picker Architecture"
mode: "agentic"
---

# 1. Cross-Platform File System Bridge <!-- card:id="native-fs-bridge" status="done" role="context" -->
\`src/lib/nativeFilePicker.ts\` abstracts file and folder I/O across Desktop shells, Mobile WebViews, modern Chromium File System Access APIs, and sandboxed browsers.
Connects to [[#desktop-pickers|1.1 Desktop Native Pickers (Tauri v2 & FSA)]] and [[#mobile-pickers|1.2 Mobile Document Pickers & Share Sheet]].

## 1.1 Desktop Native Pickers (Tauri v2 & FSA) <!-- card:id="desktop-pickers" status="done" role="spec" -->
- **Tauri v2 Desktop**: Uses \`window.__TAURI__.dialog\` and \`window.__TAURI__.fs\` for native macOS/Windows/Linux file and folder dialogs with direct disk writes.
- **File System Access API**: Uses \`showOpenFilePicker\`, \`showDirectoryPicker\`, and \`showSaveFilePicker\` while caching \`FileSystemFileHandle\` references for in-place saves.

## 1.2 Mobile Document Pickers & Share Sheet <!-- card:id="mobile-pickers" status="done" role="spec" -->
- **iOS & Android Native**: Detects Capacitor \`FilePicker\`, iOS \`UIDocumentPickerViewController\` (\`webkit.messageHandlers\`), and Android Storage Access Framework (\`AndroidFilePicker\`).
- **Native Share Sheet**: Uses \`navigator.canShare\` and \`navigator.share\` to export \`.md\` files directly to iOS Files, AirDrop, or Android apps.
`;

export function getSampleProjectWorkspace(): ProjectWorkspaceState {
  const livingSpecDoc = getSampleDocument();

  const nodes: Record<string, ProjectFileNode> = {
    'doc-living-spec': {
      id: 'doc-living-spec',
      name: 'SPECIFICATION.md',
      type: 'document',
      parentId: null,
      order: 0,
      updatedAt: 'Just now',
      description: 'Canonical Living Architecture Specification of Sakuban (策盤)',
      nativePath: '/SPECIFICATION.md',
      document: livingSpecDoc,
    },
    'folder-core': {
      id: 'folder-core',
      name: '01-core-architecture',
      type: 'folder',
      parentId: null,
      order: 1,
      updatedAt: '10 mins ago',
      description: 'Spatial 2D Miller-column canvas, XState v5 statecharts & paper craft',
    },
    'folder-statecharts': {
      id: 'folder-statecharts',
      name: 'statecharts',
      type: 'folder',
      parentId: 'folder-core',
      order: 0,
      updatedAt: '12 mins ago',
      description: 'Parallel XState v5 state machines & actor lifecycles',
    },
    'doc-workspace-machine': {
      id: 'doc-workspace-machine',
      name: 'workspace-machine-spec.md',
      type: 'document',
      parentId: 'folder-statecharts',
      order: 0,
      updatedAt: '12 mins ago',
      description: 'Parallel interaction & documentSync statechart specification',
      nativePath: '/specs/01-core-architecture/statecharts/workspace-machine-spec.md',
      document: markdownToTree(WORKSPACE_MACHINE_SPEC_MD),
    },
    'doc-miller-layout': {
      id: 'doc-miller-layout',
      name: 'miller-column-physics.md',
      type: 'document',
      parentId: 'folder-core',
      order: 1,
      updatedAt: '15 mins ago',
      description: 'Dynamic row alignment, SVG Bezier connectors & pan physics',
      nativePath: '/specs/01-core-architecture/miller-column-physics.md',
      document: markdownToTree(MILLER_PHYSICS_SPEC_MD),
    },
    'folder-context': {
      id: 'folder-context',
      name: '02-context-compiler',
      type: 'folder',
      parentId: null,
      order: 2,
      updatedAt: '25 mins ago',
      description: 'Deterministic context slicing & lossless CommonMark AST engine',
    },
    'doc-context-slicer': {
      id: 'doc-context-slicer',
      name: 'deterministic-slicer-rfc.md',
      type: 'document',
      parentId: 'folder-context',
      order: 0,
      updatedAt: '25 mins ago',
      description: 'Ancestor lineage compiler, sibling exclusion & Agent XML schema',
      nativePath: '/specs/02-context-compiler/deterministic-slicer-rfc.md',
      document: markdownToTree(CONTEXT_SLICER_RFC_MD),
    },
    'doc-markdown-ast': {
      id: 'doc-markdown-ast',
      name: 'bidirectional-markdown-spec.md',
      type: 'document',
      parentId: 'folder-context',
      order: 1,
      updatedAt: '30 mins ago',
      description: 'ATX heading mapper, HTML metadata comments & link synchronizer',
      nativePath: '/specs/02-context-compiler/bidirectional-markdown-spec.md',
      document: markdownToTree(BIDIRECTIONAL_MD_SPEC),
    },
    'folder-agentic': {
      id: 'folder-agentic',
      name: '03-agentic-worktrees',
      type: 'folder',
      parentId: null,
      order: 3,
      updatedAt: '18 mins ago',
      description: 'Delta-inspired per-slice Git worktrees, code diffs & spec mutations',
    },
    'doc-slice-worktrees': {
      id: 'doc-slice-worktrees',
      name: 'slice-worktree-studio.md',
      type: 'document',
      parentId: 'folder-agentic',
      order: 0,
      updatedAt: '18 mins ago',
      description: 'Per-slice agent threads, unified diff review & 1-click spec mutations',
      nativePath: '/specs/03-agentic-worktrees/slice-worktree-studio.md',
      document: markdownToTree(SLICE_WORKTREE_SPEC_MD),
    },
    'folder-platforms': {
      id: 'folder-platforms',
      name: '04-native-runtimes',
      type: 'folder',
      parentId: null,
      order: 4,
      updatedAt: 'Just now',
      description: 'Desktop (Tauri v2 / FSA) & Mobile (iOS / Android) native file pickers',
    },
    'doc-native-pickers': {
      id: 'doc-native-pickers',
      name: 'native-file-picker-bridge.md',
      type: 'document',
      parentId: 'folder-platforms',
      order: 0,
      updatedAt: 'Just now',
      description: 'Cross-platform file & directory picker capabilities and bridges',
      nativePath: '/specs/04-native-runtimes/native-file-picker-bridge.md',
      document: markdownToTree(NATIVE_FILE_PICKERS_SPEC_MD),
    },
  };

  return {
    version: PROJECT_WORKSPACE_VERSION,
    projectTitle: 'Sakuban (策盤) Specification Workspace',
    projectDescription:
      'Multi-document Miller-column specification repository with deterministic context slicing and native desktop/mobile file bridges.',
    activeView: 'project',
    activeNodeId: 'doc-living-spec',
    openDocumentNodeId: 'doc-living-spec',
    nodes,
  };
}

/**
 * Returns ordered child nodes (folders and documents) under `parentId` (`null` for Column 1 root items).
 */
export function getProjectChildren(
  parentId: string | null,
  nodes: Record<string, ProjectFileNode>
): ProjectFileNode[] {
  return Object.values(nodes)
    .filter((n) => n.parentId === parentId)
    .sort((a, b) => a.order - b.order);
}

/**
 * Returns the ancestor lineage array `[topLevelNodeId, ..., targetNodeId]` for a project node.
 */
export function getProjectNodeLineage(
  nodeId: string,
  nodes: Record<string, ProjectFileNode>
): string[] {
  if (nodeId === PROJECT_ROOT_ID) return [];
  const lineage: string[] = [];
  let curr: ProjectFileNode | undefined = nodes[nodeId];
  const visited = new Set<string>();

  while (curr && !visited.has(curr.id)) {
    visited.add(curr.id);
    lineage.unshift(curr.id);
    curr = curr.parentId ? nodes[curr.parentId] : undefined;
  }
  return lineage;
}

/**
 * Returns the full slash-separated relative path of a project node (e.g. `01-core-architecture/statecharts/workspace-machine-spec.md`).
 */
export function getProjectNodePathString(
  nodeId: string,
  nodes: Record<string, ProjectFileNode>
): string {
  if (nodeId === PROJECT_ROOT_ID) return '/';
  const lineage = getProjectNodeLineage(nodeId, nodes);
  return lineage.map((id) => nodes[id]?.name || id).join('/');
}

export interface ProjectNodeMetrics {
  folderCount: number;
  documentCount: number;
  cardCount: number;
  tokenEstimate: number;
  tokensUsed: number;
}

/**
 * Computes aggregate counts (folders, documents, cards, context tokens, and actual agent tokens used)
 * for a specific document, folder subtree, or the entire project (`PROJECT_ROOT_ID`).
 */
export function computeProjectNodeMetrics(
  nodeId: string,
  nodes: Record<string, ProjectFileNode>
): ProjectNodeMetrics {
  const estimateDocTokens = (
    doc?: DocumentState
  ): { cards: number; tokens: number; tokensUsed: number } => {
    if (!doc || !doc.cards) return { cards: 0, tokens: 0, tokensUsed: 0 };
    const cardList = Object.values(doc.cards);
    let chars = 0;
    for (const c of cardList) {
      chars += (c.title?.length || 0) + (c.body?.length || 0);
    }
    let tokensUsed = 0;
    if (doc.sliceSessions) {
      for (const sess of Object.values(doc.sliceSessions)) {
        const summary = computeSliceSessionSummary(sess);
        if (summary) {
          tokensUsed += summary.totalTokensUsed;
        }
      }
    }
    return {
      cards: cardList.length,
      tokens: Math.max(1, Math.ceil(chars / 4)),
      tokensUsed,
    };
  };

  if (nodeId !== PROJECT_ROOT_ID) {
    const target = nodes[nodeId];
    if (!target) {
      return { folderCount: 0, documentCount: 0, cardCount: 0, tokenEstimate: 0, tokensUsed: 0 };
    }
    if (target.type === 'document') {
      const { cards, tokens, tokensUsed } = estimateDocTokens(target.document);
      return {
        folderCount: 0,
        documentCount: 1,
        cardCount: cards,
        tokenEstimate: tokens,
        tokensUsed,
      };
    }
  }

  // Collect all descendants of folder (or all nodes if PROJECT_ROOT_ID)
  let folderCount = 0;
  let documentCount = 0;
  let cardCount = 0;
  let tokenEstimate = 0;
  let tokensUsed = 0;

  const queue: (string | null)[] = nodeId === PROJECT_ROOT_ID ? [null] : [nodeId];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const currentParentId = queue.shift()!;
    const children = getProjectChildren(currentParentId, nodes);
    for (const child of children) {
      if (visited.has(child.id)) continue;
      visited.add(child.id);
      if (child.type === 'folder') {
        folderCount++;
        queue.push(child.id);
      } else {
        documentCount++;
        const stats = estimateDocTokens(child.document);
        cardCount += stats.cards;
        tokenEstimate += stats.tokens;
        tokensUsed += stats.tokensUsed;
      }
    }
  }

  return { folderCount, documentCount, cardCount, tokenEstimate, tokensUsed };
}

/**
 * Synchronizes an updated `DocumentState` from the Card Outliner back into its `ProjectFileNode`.
 */
export function syncOpenDocumentIntoWorkspace(
  workspace: ProjectWorkspaceState,
  doc: DocumentState
): ProjectWorkspaceState {
  const openNode = workspace.nodes[workspace.openDocumentNodeId];
  if (!openNode || openNode.type !== 'document') return workspace;

  return {
    ...workspace,
    nodes: {
      ...workspace.nodes,
      [openNode.id]: {
        ...openNode,
        document: doc,
        updatedAt: 'Just now',
      },
    },
  };
}

/**
 * Creates a new folder inside `parentId` (`null` for top-level Column 1).
 */
export function createProjectFolder(
  workspace: ProjectWorkspaceState,
  parentId: string | null,
  name: string,
  description?: string
): ProjectWorkspaceState {
  const cleanParentId = parentId === PROJECT_ROOT_ID ? null : parentId;
  const existingIds = new Set(Object.keys(workspace.nodes));
  const newId = generateSlug(`folder-${name || 'new-folder'}`, existingIds);
  const siblings = getProjectChildren(cleanParentId, workspace.nodes);

  const folderNode: ProjectFileNode = {
    id: newId,
    name: name.trim() || 'new-folder',
    type: 'folder',
    parentId: cleanParentId,
    order: siblings.length,
    updatedAt: 'Just now',
    description: description?.trim() || 'Specification directory',
  };

  return {
    ...workspace,
    activeNodeId: newId,
    nodes: {
      ...workspace.nodes,
      [newId]: folderNode,
    },
  };
}

/**
 * Creates a new Markdown specification document inside `parentId` (`null` for top-level Column 1).
 */
export function createProjectDocument(
  workspace: ProjectWorkspaceState,
  parentId: string | null,
  filename: string,
  docTitle?: string,
  mode: DocumentMode = 'plain'
): ProjectWorkspaceState {
  const cleanParentId = parentId === PROJECT_ROOT_ID ? null : parentId;
  const existingIds = new Set(Object.keys(workspace.nodes));
  const rawName = filename.trim() || 'untitled-spec.md';
  const normalizedFilename = rawName.endsWith('.md') ? rawName : `${rawName}.md`;
  const newId = generateSlug(`doc-${normalizedFilename.replace(/\.md$/i, '')}`, existingIds);
  const siblings = getProjectChildren(cleanParentId, workspace.nodes);

  const computedTitle =
    docTitle?.trim() ||
    normalizedFilename
      .replace(/\.md$/i, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, (l) => l.toUpperCase());

  const initialMarkdown = `---
title: "${computedTitle}"
mode: "${mode}"
---

# 1. Overview & Goals <!-- card:id="spec-overview" status="ready" role="context" -->
High-level scope, architectural context, and objectives for **${computedTitle}**.

## 1.1 Core Specification <!-- card:id="core-spec" status="draft" role="spec" -->
Define deterministic invariants, interfaces, and implementation requirements here.
`;

  const newDocNode: ProjectFileNode = {
    id: newId,
    name: normalizedFilename,
    type: 'document',
    parentId: cleanParentId,
    order: siblings.length,
    updatedAt: 'Just now',
    description: computedTitle,
    document: markdownToTree(initialMarkdown),
  };

  return {
    ...workspace,
    activeNodeId: newId,
    openDocumentNodeId: newId,
    nodes: {
      ...workspace.nodes,
      [newId]: newDocNode,
    },
  };
}

/**
 * Renames a folder or document node (and updates document title if desired).
 */
export function renameProjectNode(
  workspace: ProjectWorkspaceState,
  nodeId: string,
  newName: string,
  newDescription?: string
): ProjectWorkspaceState {
  if (nodeId === PROJECT_ROOT_ID) {
    return {
      ...workspace,
      projectTitle: newName.trim() || workspace.projectTitle,
      projectDescription:
        newDescription !== undefined ? newDescription.trim() : workspace.projectDescription,
    };
  }

  const target = workspace.nodes[nodeId];
  if (!target) return workspace;

  const trimmed = newName.trim() || target.name;
  const normalizedName =
    target.type === 'document' && !trimmed.endsWith('.md') ? `${trimmed}.md` : trimmed;

  return {
    ...workspace,
    nodes: {
      ...workspace.nodes,
      [nodeId]: {
        ...target,
        name: normalizedName,
        description: newDescription !== undefined ? newDescription.trim() : target.description,
        updatedAt: 'Just now',
      },
    },
  };
}

/**
 * Moves a folder or document into another target folder (`null` for project root).
 * Prevents moving a folder into itself or one of its own descendants.
 */
export function moveProjectNode(
  workspace: ProjectWorkspaceState,
  nodeId: string,
  targetFolderId: string | null
): ProjectWorkspaceState {
  const node = workspace.nodes[nodeId];
  if (!node) return workspace;

  const normalizedTargetId = targetFolderId === PROJECT_ROOT_ID ? null : targetFolderId;
  if (node.parentId === normalizedTargetId) return workspace;

  if (normalizedTargetId !== null) {
    const targetFolder = workspace.nodes[normalizedTargetId];
    if (!targetFolder || targetFolder.type !== 'folder') return workspace;
    const targetLineage = getProjectNodeLineage(normalizedTargetId, workspace.nodes);
    if (targetLineage.includes(nodeId)) {
      // Cannot move a folder into its own descendant
      return workspace;
    }
  }

  const destinationSiblings = getProjectChildren(normalizedTargetId, workspace.nodes);

  return {
    ...workspace,
    nodes: {
      ...workspace.nodes,
      [nodeId]: {
        ...node,
        parentId: normalizedTargetId,
        order: destinationSiblings.length,
        updatedAt: 'Just now',
      },
    },
  };
}

/**
 * Reorders a project node up or down among its siblings in the same Miller column.
 */
export function reorderProjectNode(
  workspace: ProjectWorkspaceState,
  nodeId: string,
  direction: 'up' | 'down'
): ProjectWorkspaceState {
  const node = workspace.nodes[nodeId];
  if (!node) return workspace;

  const siblings = getProjectChildren(node.parentId, workspace.nodes);
  const idx = siblings.findIndex((s) => s.id === nodeId);
  if (idx === -1) return workspace;

  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= siblings.length) return workspace;

  const other = siblings[swapIdx];
  return {
    ...workspace,
    nodes: {
      ...workspace.nodes,
      [node.id]: { ...node, order: other.order },
      [other.id]: { ...other, order: node.order },
    },
  };
}

/**
 * Duplicates a specification document node in the same folder.
 */
export function duplicateProjectDocument(
  workspace: ProjectWorkspaceState,
  nodeId: string
): ProjectWorkspaceState {
  const target = workspace.nodes[nodeId];
  if (!target || target.type !== 'document' || !target.document) return workspace;

  const existingIds = new Set(Object.keys(workspace.nodes));
  const baseName = target.name.replace(/\.md$/i, '');
  const copyName = `${baseName}-copy.md`;
  const newId = generateSlug(`doc-${baseName}-copy`, existingIds);
  const siblings = getProjectChildren(target.parentId, workspace.nodes);

  const clonedDoc: DocumentState = JSON.parse(JSON.stringify(target.document));
  clonedDoc.title = `${clonedDoc.title} (Copy)`;

  const copyNode: ProjectFileNode = {
    id: newId,
    name: copyName,
    type: 'document',
    parentId: target.parentId,
    order: siblings.length,
    updatedAt: 'Just now',
    description: clonedDoc.title,
    document: clonedDoc,
  };

  return {
    ...workspace,
    activeNodeId: newId,
    nodes: {
      ...workspace.nodes,
      [newId]: copyNode,
    },
  };
}

/**
 * Deletes a folder (and all its nested children) or a document node.
 * Ensures at least one specification document always remains in the workspace.
 */
export function deleteProjectNode(
  workspace: ProjectWorkspaceState,
  nodeId: string
): ProjectWorkspaceState {
  const target = workspace.nodes[nodeId];
  if (!target) return workspace;

  const toDelete = new Set<string>([nodeId]);
  let added = true;
  while (added) {
    added = false;
    for (const n of Object.values(workspace.nodes)) {
      if (n.parentId && toDelete.has(n.parentId) && !toDelete.has(n.id)) {
        toDelete.add(n.id);
        added = true;
      }
    }
  }

  const remainingNodes: Record<string, ProjectFileNode> = {};
  for (const [id, n] of Object.entries(workspace.nodes)) {
    if (!toDelete.has(id)) {
      remainingNodes[id] = n;
    }
  }

  // Ensure at least one document exists
  const remainingDocs = Object.values(remainingNodes).filter((n) => n.type === 'document');
  if (remainingDocs.length === 0) {
    const sample = getSampleDocument();
    remainingNodes['doc-living-spec'] = {
      id: 'doc-living-spec',
      name: 'SPECIFICATION.md',
      type: 'document',
      parentId: null,
      order: 0,
      updatedAt: 'Just now',
      description: sample.title,
      document: sample,
    };
  }

  const allRemainingDocs = Object.values(remainingNodes).filter((n) => n.type === 'document');
  const nextOpenDocId = remainingNodes[workspace.openDocumentNodeId]
    ? workspace.openDocumentNodeId
    : allRemainingDocs[0].id;

  let nextActiveId = workspace.activeNodeId;
  if (toDelete.has(workspace.activeNodeId)) {
    const parentSiblings = getProjectChildren(target.parentId, remainingNodes);
    if (parentSiblings.length > 0) {
      nextActiveId = parentSiblings[0].id;
    } else if (target.parentId && remainingNodes[target.parentId]) {
      nextActiveId = target.parentId;
    } else {
      nextActiveId = nextOpenDocId;
    }
  }

  return {
    ...workspace,
    activeNodeId: nextActiveId,
    openDocumentNodeId: nextOpenDocId,
    nodes: remainingNodes,
  };
}

/**
 * Imports one or more `NativePickedFile` items (including nested folder paths from directory pickers)
 * into `targetFolderId` (`null` for project root), reconstructing intermediate folders automatically.
 */
export function importPickedFilesIntoWorkspace(
  workspace: ProjectWorkspaceState,
  targetFolderId: string | null,
  pickedFiles: NativePickedFile[]
): ProjectWorkspaceState {
  if (!pickedFiles || pickedFiles.length === 0) return workspace;

  const baseParentId =
    targetFolderId === PROJECT_ROOT_ID
      ? null
      : workspace.nodes[targetFolderId || '']?.type === 'folder'
      ? targetFolderId
      : workspace.nodes[targetFolderId || '']?.parentId ?? null;

  const updatedNodes: Record<string, ProjectFileNode> = { ...workspace.nodes };
  const existingIds = new Set(Object.keys(updatedNodes));

  const findOrCreateFolder = (parentId: string | null, folderName: string): string => {
    const existing = Object.values(updatedNodes).find(
      (n) =>
        n.type === 'folder' &&
        n.parentId === parentId &&
        n.name.toLowerCase() === folderName.toLowerCase()
    );
    if (existing) return existing.id;

    const id = generateSlug(`folder-${folderName}`, existingIds);
    const siblings = getProjectChildren(parentId, updatedNodes);
    updatedNodes[id] = {
      id,
      name: folderName,
      type: 'folder',
      parentId,
      order: siblings.length,
      updatedAt: 'Just now',
      description: `Imported directory: ${folderName}`,
    };
    return id;
  };

  let lastImportedDocId = workspace.openDocumentNodeId;

  for (const picked of pickedFiles) {
    const rawRel = (picked.relativePath || picked.name).replace(/\\/g, '/').replace(/^\/+/, '');
    const segments = rawRel.split('/').filter(Boolean);
    const fileName = segments.pop() || picked.name || 'imported-spec.md';
    const normalizedFileName = fileName.endsWith('.md') ? fileName : `${fileName}.md`;

    let currentFolderId: string | null = baseParentId;
    for (const folderSeg of segments) {
      currentFolderId = findOrCreateFolder(currentFolderId, folderSeg);
    }

    const parsedDoc = markdownToTree(picked.content);
    if (
      parsedDoc.title === 'Sakuban Keikaku Specification' &&
      !picked.content.includes('Sakuban Keikaku Specification')
    ) {
      parsedDoc.title = normalizedFileName.replace(/\.md$/i, '');
    }

    const existingDoc = Object.values(updatedNodes).find(
      (n) =>
        n.type === 'document' &&
        n.parentId === currentFolderId &&
        n.name.toLowerCase() === normalizedFileName.toLowerCase()
    );

    if (existingDoc) {
      updatedNodes[existingDoc.id] = {
        ...existingDoc,
        document: parsedDoc,
        description: parsedDoc.title,
        nativePath: picked.relativePath || normalizedFileName,
        updatedAt: 'Just now',
      };
      lastImportedDocId = existingDoc.id;
    } else {
      const docId = generateSlug(
        `doc-${normalizedFileName.replace(/\.md$/i, '')}`,
        existingIds
      );
      const siblings = getProjectChildren(currentFolderId, updatedNodes);
      updatedNodes[docId] = {
        id: docId,
        name: normalizedFileName,
        type: 'document',
        parentId: currentFolderId,
        order: siblings.length,
        updatedAt: 'Just now',
        description: parsedDoc.title,
        nativePath: picked.relativePath || normalizedFileName,
        document: parsedDoc,
      };
      lastImportedDocId = docId;
    }
  }

  return {
    ...workspace,
    activeNodeId: lastImportedDocId,
    openDocumentNodeId: lastImportedDocId,
    nodes: updatedNodes,
  };
}

/**
 * Helper to compute token count for a specific card inside a document preview.
 */
export function getCardTokenCount(cardId: string, doc: DocumentState): number {
  return calculateBranchTokens(cardId, doc.cards);
}
