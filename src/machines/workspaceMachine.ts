import { setup, assign } from 'xstate';
import {
  CardNode,
  CardRole,
  CardStatus,
  DocumentMode,
  DocumentState,
  DOC_ROOT_ID,
  ProjectWorkspaceState,
  SliceAgentSession,
  SliceInspectorTab,
  SliceSessionStatus,
  WorkspaceViewMode,
} from '../types';
import { generateSlug, updateLinkedTitles, extractLinks } from '../lib/markdownEngine';
import { createDefaultStorageAdapter } from '../lib/storageAdapter';
import { getSampleDocument } from '../lib/sampleDocument';
import {
  getSampleProjectWorkspace,
  syncOpenDocumentIntoWorkspace,
} from '../lib/projectWorkspace';

export { DOC_ROOT_ID };

const storage = createDefaultStorageAdapter();
const MAX_HISTORY_STACK = 30;

export interface WorkspaceContext {
  doc: DocumentState;
  projectWorkspace: ProjectWorkspaceState;
  activeCardId: string;
  focusBranchOnly: boolean;
  past: DocumentState[];
  future: DocumentState[];
  editingDraft: {
    id: string;
    title: string;
    body: string;
    status: CardStatus;
    role?: CardRole;
    isNew?: boolean;
  } | null;
  linkSearchQuery: string;
  inspectingTab: SliceInspectorTab;
  inspectingScope: 'active' | 'all';
  lastSavedAt: number | null;
}

export type WorkspaceEvent =
  | { type: 'SELECT_CARD'; cardId: string }
  | { type: 'NAV_UP' }
  | { type: 'NAV_DOWN' }
  | { type: 'NAV_LEFT' }
  | { type: 'NAV_RIGHT' }
  | { type: 'START_EDITING'; cardId?: string }
  | { type: 'UPDATE_DRAFT'; title?: string; body?: string; status?: CardStatus; role?: CardRole }
  | { type: 'TRIGGER_AUTOCOMPLETE'; query: string }
  | { type: 'UPDATE_AUTOCOMPLETE_QUERY'; query: string }
  | { type: 'SELECT_LINK'; targetCardId: string; targetTitle: string }
  | { type: 'DISMISS_AUTOCOMPLETE' }
  | { type: 'COMMIT_DRAFT' }
  | { type: 'CANCEL_DRAFT' }
  | { type: 'CREATE_SIBLING'; belowCardId?: string }
  | { type: 'CREATE_CHILD'; parentCardId?: string }
  | { type: 'DELETE_CARD'; cardId: string }
  | { type: 'MOVE_CARD_ORDER'; cardId: string; direction: 'up' | 'down' }
  | { type: 'INDENT_CARD'; cardId?: string }
  | { type: 'OUTDENT_CARD'; cardId?: string }
  | {
      type: 'SPLIT_CARD';
      cardId?: string;
      cursorOffset?: number;
      currentTitle?: string;
      currentBody?: string;
    }
  | { type: 'MERGE_WITH_PREVIOUS'; cardId?: string }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'TOGGLE_FOCUS_BRANCH_ONLY' }
  | { type: 'SET_FOCUS_BRANCH_ONLY'; value: boolean }
  | { type: 'FOLLOW_LINK'; cardId: string }
  | { type: 'UPDATE_CARD_STATUS'; cardId: string; status: CardStatus }
  | { type: 'UPDATE_CARD_ROLE'; cardId: string; role: CardRole }
  | { type: 'SET_DOCUMENT_MODE'; mode: DocumentMode }
  | { type: 'SET_DOCUMENT_TITLE'; title: string }
  | { type: 'LOAD_DOCUMENT'; doc: DocumentState }
  | { type: 'RESET_TO_SAMPLE' }
  | { type: 'HYDRATE_PROJECT_WORKSPACE'; workspace: ProjectWorkspaceState }
  | { type: 'SET_WORKSPACE_VIEW'; view: WorkspaceViewMode }
  | { type: 'OPEN_PROJECT_DOCUMENT'; docNodeId: string; initialCardId?: string }
  | {
      type: 'UPDATE_PROJECT_WORKSPACE';
      updater: (prev: ProjectWorkspaceState) => ProjectWorkspaceState;
      loadOpenDoc?: boolean;
    }
  | { type: 'OPEN_INSPECT_SLICE'; tab?: SliceInspectorTab; scope?: 'active' | 'all'; cardId?: string }
  | { type: 'CLOSE_INSPECT_SLICE' }
  | { type: 'SET_INSPECT_TAB'; tab: SliceInspectorTab }
  | { type: 'SET_INSPECT_SCOPE'; scope: 'active' | 'all' }
  | { type: 'DECOMPOSE_APPLY'; parentId: string; subCards: Array<{ title: string; body: string; role: CardRole }> }
  | { type: 'UPSERT_SLICE_SESSION'; sliceCardId: string; session: SliceAgentSession }
  | { type: 'APPLY_SLICE_MUTATION'; sliceCardId: string; messageId: string; mutationId: string }
  | { type: 'APPLY_ALL_SLICE_MUTATIONS'; sliceCardId: string; messageId: string }
  | {
      type: 'REVIEW_SLICE_DIFF';
      sliceCardId: string;
      messageId: string;
      diffId: string;
      reviewState: 'pending' | 'approved' | 'changes_requested';
    }
  | { type: 'UPDATE_SLICE_STATUS'; sliceCardId: string; status: SliceSessionStatus };

export function getActiveLineage(activeCardId: string, cards: Record<string, CardNode>): string[] {
  const lineage: string[] = [];
  let curr: CardNode | undefined = cards[activeCardId];
  const visited = new Set<string>();

  while (curr && !visited.has(curr.id)) {
    visited.add(curr.id);
    lineage.unshift(curr.id);
    curr = curr.parentId ? cards[curr.parentId] : undefined;
  }
  return lineage;
}

export function getSiblings(cardId: string, cards: Record<string, CardNode>): CardNode[] {
  const card = cards[cardId];
  if (!card) return [];
  const parentId = card.parentId;
  return Object.values(cards)
    .filter((c) => c.parentId === parentId)
    .sort((a, b) => a.order - b.order);
}

export function getChildren(cardId: string, cards: Record<string, CardNode>): CardNode[] {
  return Object.values(cards)
    .filter((c) => c.parentId === cardId)
    .sort((a, b) => a.order - b.order);
}

export function getRootCards(cards: Record<string, CardNode>): CardNode[] {
  return Object.values(cards)
    .filter((c) => c.parentId === null)
    .sort((a, b) => a.order - b.order);
}

function pushUndoSnapshot(context: WorkspaceContext, nextDoc: DocumentState): Partial<WorkspaceContext> {
  const pastStack = Array.isArray(context.past) ? context.past : [];
  const nextPast = [...pastStack.slice(-(MAX_HISTORY_STACK - 1)), context.doc];
  const nextWorkspace = context.projectWorkspace
    ? syncOpenDocumentIntoWorkspace(context.projectWorkspace, nextDoc)
    : getSampleProjectWorkspace();
  return {
    doc: nextDoc,
    projectWorkspace: nextWorkspace,
    past: nextPast,
    future: [],
  };
}

export function deleteCardFromContext(context: WorkspaceContext, cardId: string): Partial<WorkspaceContext> {
  const cardToDelete = context.doc.cards[cardId];
  if (!cardToDelete) return {};

  // Find all descendants recursively
  const toDelete = new Set<string>([cardId]);
  let addedMore = true;
  while (addedMore) {
    addedMore = false;
    for (const c of Object.values(context.doc.cards)) {
      if (c.parentId && toDelete.has(c.parentId) && !toDelete.has(c.id)) {
        toDelete.add(c.id);
        addedMore = true;
      }
    }
  }

  const updatedCards: Record<string, CardNode> = {};
  for (const [id, c] of Object.entries(context.doc.cards)) {
    if (!toDelete.has(id)) {
      updatedCards[id] = c;
    }
  }

  // Determine next active card
  let nextActiveId = context.activeCardId;
  if (toDelete.has(context.activeCardId)) {
    const siblings = cardToDelete.parentId
      ? getChildren(cardToDelete.parentId, context.doc.cards)
      : getRootCards(context.doc.cards);
    const validSiblings = siblings.filter((s) => !toDelete.has(s.id));
    if (validSiblings.length > 0) {
      const prev = validSiblings.find((s) => s.order < cardToDelete.order);
      nextActiveId = prev ? prev.id : validSiblings[0].id;
    } else if (cardToDelete.parentId && updatedCards[cardToDelete.parentId]) {
      nextActiveId = cardToDelete.parentId;
    } else {
      const remainingRoots = getRootCards(updatedCards);
      nextActiveId = remainingRoots[0]?.id || '';
    }
  }

  if (Object.keys(updatedCards).length === 0) {
    const fallbackId = 'overview';
    updatedCards[fallbackId] = {
      id: fallbackId,
      title: 'Overview',
      body: '',
      status: 'draft',
      parentId: null,
      order: 0,
      links: [],
    };
    nextActiveId = fallbackId;
  }

  const nextDoc = { ...context.doc, cards: updatedCards };
  return {
    ...pushUndoSnapshot(context, nextDoc),
    activeCardId: nextActiveId,
    editingDraft: null,
  };
}

export function indentCardInContext(context: WorkspaceContext, rawCardId?: string): Partial<WorkspaceContext> {
  const cardId = rawCardId || context.activeCardId;
  if (!cardId || cardId === DOC_ROOT_ID) return {};
  const card = context.doc.cards[cardId];
  if (!card) return {};

  const siblings = getSiblings(card.id, context.doc.cards);
  const currIdx = siblings.findIndex((s) => s.id === card.id);
  // Must have a preceding sibling to indent under
  if (currIdx <= 0) return {};

  const newParent = siblings[currIdx - 1];
  const newParentChildren = getChildren(newParent.id, context.doc.cards);

  const updatedCards = { ...context.doc.cards };
  // Reparent target card to the end of newParent's children
  updatedCards[card.id] = {
    ...card,
    parentId: newParent.id,
    order: newParentChildren.length,
  };

  // Re-index remaining siblings in the old parent group
  const remainingOldSiblings = siblings.filter((s) => s.id !== card.id);
  remainingOldSiblings.forEach((sib, idx) => {
    updatedCards[sib.id] = { ...sib, order: idx };
  });

  const nextDoc = { ...context.doc, cards: updatedCards };
  return {
    ...pushUndoSnapshot(context, nextDoc),
    activeCardId: card.id,
  };
}

export function outdentCardInContext(context: WorkspaceContext, rawCardId?: string): Partial<WorkspaceContext> {
  const cardId = rawCardId || context.activeCardId;
  if (!cardId || cardId === DOC_ROOT_ID) return {};
  const card = context.doc.cards[cardId];
  if (!card || !card.parentId) return {};

  const currentParent = context.doc.cards[card.parentId];
  if (!currentParent) return {};

  const newParentId = currentParent.parentId;
  const parentSiblings = newParentId
    ? getChildren(newParentId, context.doc.cards)
    : getRootCards(context.doc.cards);
  const parentIdx = parentSiblings.findIndex((p) => p.id === currentParent.id);
  const insertOrder = parentIdx >= 0 ? parentSiblings[parentIdx].order + 1 : parentSiblings.length;

  const updatedCards = { ...context.doc.cards };

  // Shift subsequent siblings in the target parent level
  for (const sib of parentSiblings) {
    if (sib.order >= insertOrder) {
      updatedCards[sib.id] = { ...sib, order: sib.order + 1 };
    }
  }

  // Re-index old siblings
  const oldSiblings = getChildren(currentParent.id, context.doc.cards).filter(
    (s) => s.id !== card.id
  );
  oldSiblings.forEach((sib, idx) => {
    updatedCards[sib.id] = { ...sib, order: idx };
  });

  updatedCards[card.id] = {
    ...card,
    parentId: newParentId,
    order: insertOrder,
  };

  const nextDoc = { ...context.doc, cards: updatedCards };
  return {
    ...pushUndoSnapshot(context, nextDoc),
    activeCardId: card.id,
  };
}

export function splitCardInContext(
  context: WorkspaceContext,
  params: {
    cardId?: string;
    cursorOffset?: number;
    currentTitle?: string;
    currentBody?: string;
  }
): Partial<WorkspaceContext> {
  const targetId = params.cardId || context.editingDraft?.id || context.activeCardId;
  if (!targetId || targetId === DOC_ROOT_ID) return {};
  const existingCard = context.doc.cards[targetId];
  if (!existingCard) return {};

  const fullTitle = (params.currentTitle ?? context.editingDraft?.title ?? existingCard.title).trim() || 'Untitled Card';
  const fullBody = params.currentBody ?? context.editingDraft?.body ?? existingCard.body;
  const offset =
    typeof params.cursorOffset === 'number'
      ? Math.max(0, Math.min(fullBody.length, params.cursorOffset))
      : Math.floor(fullBody.length / 2);

  let firstBody = fullBody.slice(0, offset).trim();
  let remainder = fullBody.slice(offset).trim();

  // If cursor was at the very end or very start of body, split by paragraphs if possible
  if (!remainder && fullBody.includes('\n\n')) {
    const paragraphs = fullBody.split(/\n\n+/);
    const mid = Math.max(1, Math.floor(paragraphs.length / 2));
    firstBody = paragraphs.slice(0, mid).join('\n\n').trim();
    remainder = paragraphs.slice(mid).join('\n\n').trim();
  }

  let newCardTitle = `${fullTitle} (Part 2)`;
  let newCardBody = remainder;

  if (remainder) {
    const lines = remainder.split('\n');
    const firstLine = lines[0].replace(/^#+\s*/, '').replace(/^\s*[-*]\s+/, '').trim();
    if (firstLine.length > 0 && firstLine.length <= 80 && lines.length > 1) {
      newCardTitle = firstLine;
      newCardBody = lines.slice(1).join('\n').trim();
    }
  }

  const siblings = getSiblings(existingCard.id, context.doc.cards);
  const insertOrder = existingCard.order + 1;
  const existingIds = new Set(Object.keys(context.doc.cards));
  const newId = generateSlug(newCardTitle || 'split-card', existingIds);

  const updatedCards: Record<string, CardNode> = { ...context.doc.cards };
  for (const sib of siblings) {
    if (sib.order >= insertOrder) {
      updatedCards[sib.id] = { ...sib, order: sib.order + 1 };
    }
  }

  updatedCards[existingCard.id] = {
    ...existingCard,
    title: fullTitle,
    body: firstBody,
    links: extractLinks(firstBody),
  };

  const newCard: CardNode = {
    id: newId,
    title: newCardTitle,
    body: newCardBody,
    status: existingCard.status,
    role: existingCard.role,
    parentId: existingCard.parentId,
    order: insertOrder,
    links: extractLinks(newCardBody),
  };
  updatedCards[newId] = newCard;

  const nextDoc = { ...context.doc, cards: updatedCards };
  return {
    ...pushUndoSnapshot(context, nextDoc),
    activeCardId: newId,
    editingDraft: {
      id: newId,
      title: newCard.title,
      body: newCard.body,
      status: newCard.status,
      role: newCard.role,
      isNew: false,
    },
  };
}

export function mergeCardWithPreviousInContext(
  context: WorkspaceContext,
  rawCardId?: string
): Partial<WorkspaceContext> {
  const targetId = rawCardId || context.editingDraft?.id || context.activeCardId;
  if (!targetId || targetId === DOC_ROOT_ID) return {};
  const card = context.doc.cards[targetId];
  if (!card) return {};

  const siblings = getSiblings(card.id, context.doc.cards);
  const currIdx = siblings.findIndex((s) => s.id === card.id);
  if (currIdx <= 0) return {};

  const prevSibling = siblings[currIdx - 1];
  const cardBodyToMerge = (context.editingDraft?.id === card.id ? context.editingDraft.body : card.body).trim();
  const cardTitleToMerge = (context.editingDraft?.id === card.id ? context.editingDraft.title : card.title).trim();

  const mergedAddition = cardBodyToMerge
    ? `**${cardTitleToMerge}**\n${cardBodyToMerge}`
    : `**${cardTitleToMerge}**`;
  const combinedBody = prevSibling.body.trim()
    ? `${prevSibling.body.trim()}\n\n${mergedAddition}`
    : mergedAddition;

  const updatedCards: Record<string, CardNode> = { ...context.doc.cards };
  delete updatedCards[card.id];

  // Move any children of the merged card onto prevSibling
  const prevChildren = getChildren(prevSibling.id, context.doc.cards);
  const targetChildren = getChildren(card.id, context.doc.cards);
  targetChildren.forEach((child, idx) => {
    updatedCards[child.id] = {
      ...child,
      parentId: prevSibling.id,
      order: prevChildren.length + idx,
    };
  });

  // Re-index remaining siblings
  const remainingSiblings = siblings.filter((s) => s.id !== card.id);
  remainingSiblings.forEach((sib, idx) => {
    updatedCards[sib.id] = { ...sib, order: idx };
  });

  updatedCards[prevSibling.id] = {
    ...prevSibling,
    body: combinedBody,
    links: extractLinks(combinedBody),
  };

  const nextDoc = { ...context.doc, cards: updatedCards };
  return {
    ...pushUndoSnapshot(context, nextDoc),
    activeCardId: prevSibling.id,
    editingDraft: null,
  };
}

function performUndo(context: WorkspaceContext): Partial<WorkspaceContext> {
  if (context.past.length === 0) return {};
  const previousDoc = context.past[context.past.length - 1];
  const nextPast = context.past.slice(0, -1);
  const nextFuture = [context.doc, ...context.future.slice(0, MAX_HISTORY_STACK - 1)];
  const nextActiveId =
    previousDoc.cards[context.activeCardId] || context.activeCardId === DOC_ROOT_ID
      ? context.activeCardId
      : getRootCards(previousDoc.cards)[0]?.id || Object.keys(previousDoc.cards)[0] || '';

  return {
    doc: previousDoc,
    projectWorkspace: syncOpenDocumentIntoWorkspace(context.projectWorkspace, previousDoc),
    past: nextPast,
    future: nextFuture,
    activeCardId: nextActiveId,
    editingDraft: null,
  };
}

function performRedo(context: WorkspaceContext): Partial<WorkspaceContext> {
  if (context.future.length === 0) return {};
  const nextDoc = context.future[0];
  const nextFuture = context.future.slice(1);
  const nextPast = [...context.past.slice(-(MAX_HISTORY_STACK - 1)), context.doc];
  const nextActiveId =
    nextDoc.cards[context.activeCardId] || context.activeCardId === DOC_ROOT_ID
      ? context.activeCardId
      : getRootCards(nextDoc.cards)[0]?.id || Object.keys(nextDoc.cards)[0] || '';

  return {
    doc: nextDoc,
    projectWorkspace: syncOpenDocumentIntoWorkspace(context.projectWorkspace, nextDoc),
    past: nextPast,
    future: nextFuture,
    activeCardId: nextActiveId,
    editingDraft: null,
  };
}

export const workspaceMachine = setup({
  types: {
    context: {} as WorkspaceContext,
    events: {} as WorkspaceEvent,
  },
  actions: {
    persistToStorage: ({ context }) => {
      storage.saveDocument(context.doc);
      storage.saveProjectWorkspace?.(context.projectWorkspace);
    },
  },
}).createMachine({
  id: 'workspace',
  type: 'parallel',
  context: () => {
    const sample = getSampleDocument();
    const sampleProjectWorkspace = getSampleProjectWorkspace();
    const firstRoot = getRootCards(sample.cards)[0]?.id || 'arch-core';
    return {
      doc: sample,
      projectWorkspace: sampleProjectWorkspace,
      activeCardId: firstRoot,
      focusBranchOnly: false,
      past: [],
      future: [],
      editingDraft: null,
      linkSearchQuery: '',
      inspectingTab: 'xml',
      inspectingScope: 'active',
      lastSavedAt: Date.now(),
    };
  },
  on: {
    HYDRATE_PROJECT_WORKSPACE: {
      actions: assign(({ context, event }) => {
        const ws = event.workspace;
        const openDocNode = ws.nodes[ws.openDocumentNodeId];
        const nextDoc = openDocNode?.document || context.doc;
        const firstRoot = getRootCards(nextDoc.cards)[0]?.id || Object.keys(nextDoc.cards)[0] || '';
        return {
          projectWorkspace: ws,
          doc: nextDoc,
          activeCardId: firstRoot,
          past: [],
          future: [],
        };
      }),
    },
    SET_WORKSPACE_VIEW: {
      actions: assign(({ context, event }) => {
        const nextWs: ProjectWorkspaceState = {
          ...context.projectWorkspace,
          activeView: event.view,
        };
        storage.saveProjectWorkspace?.(nextWs);
        return {
          projectWorkspace: nextWs,
        };
      }),
    },
    OPEN_PROJECT_DOCUMENT: {
      actions: assign(({ context, event }) => {
        const targetNode = context.projectWorkspace.nodes[event.docNodeId];
        if (!targetNode || targetNode.type !== 'document' || !targetNode.document) {
          return {};
        }
        const nextDoc = targetNode.document;
        const roots = getRootCards(nextDoc.cards);
        const nextActiveId =
          event.initialCardId && nextDoc.cards[event.initialCardId]
            ? event.initialCardId
            : roots[0]?.id || Object.keys(nextDoc.cards)[0] || '';
        const nextWs: ProjectWorkspaceState = {
          ...context.projectWorkspace,
          activeView: 'document',
          activeNodeId: event.docNodeId,
          openDocumentNodeId: event.docNodeId,
        };
        storage.saveProjectWorkspace?.(nextWs);
        storage.saveDocument(nextDoc);
        return {
          doc: nextDoc,
          projectWorkspace: nextWs,
          activeCardId: nextActiveId,
          past: [],
          future: [],
          editingDraft: null,
        };
      }),
    },
    UPDATE_PROJECT_WORKSPACE: {
      actions: assign(({ context, event }) => {
        const nextWs = event.updater(context.projectWorkspace);
        storage.saveProjectWorkspace?.(nextWs);
        if (event.loadOpenDoc) {
          const openNode = nextWs.nodes[nextWs.openDocumentNodeId];
          if (openNode?.document) {
            const roots = getRootCards(openNode.document.cards);
            return {
              projectWorkspace: nextWs,
              doc: openNode.document,
              activeCardId: roots[0]?.id || Object.keys(openNode.document.cards)[0] || '',
              past: [],
              future: [],
              editingDraft: null,
            };
          }
        }
        return {
          projectWorkspace: nextWs,
        };
      }),
    },
    TOGGLE_FOCUS_BRANCH_ONLY: {
      actions: assign({
        focusBranchOnly: ({ context }) => !context.focusBranchOnly,
      }),
    },
    SET_FOCUS_BRANCH_ONLY: {
      actions: assign({
        focusBranchOnly: ({ event }) => event.value,
      }),
    },
  },
  states: {
    interaction: {
      initial: 'navigating',
      states: {
        navigating: {
          on: {
            UNDO: {
              actions: assign(({ context }) => performUndo(context)),
            },
            REDO: {
              actions: assign(({ context }) => performRedo(context)),
            },
            SELECT_CARD: {
              actions: assign({
                activeCardId: ({ event }) => event.cardId,
              }),
            },
            NAV_UP: {
              actions: assign({
                activeCardId: ({ context }) => {
                  const siblings = getSiblings(context.activeCardId, context.doc.cards);
                  const idx = siblings.findIndex((c) => c.id === context.activeCardId);
                  if (idx > 0) {
                    return siblings[idx - 1].id;
                  }
                  return context.activeCardId;
                },
              }),
            },
            NAV_DOWN: {
              actions: assign({
                activeCardId: ({ context }) => {
                  const siblings = getSiblings(context.activeCardId, context.doc.cards);
                  const idx = siblings.findIndex((c) => c.id === context.activeCardId);
                  if (idx >= 0 && idx < siblings.length - 1) {
                    return siblings[idx + 1].id;
                  }
                  return context.activeCardId;
                },
              }),
            },
            NAV_LEFT: {
              actions: assign({
                activeCardId: ({ context }) => {
                  if (context.activeCardId === DOC_ROOT_ID) {
                    return DOC_ROOT_ID;
                  }
                  const curr = context.doc.cards[context.activeCardId];
                  if (curr && curr.parentId && context.doc.cards[curr.parentId]) {
                    return curr.parentId;
                  }
                  if (curr && curr.parentId === null) {
                    return DOC_ROOT_ID;
                  }
                  return context.activeCardId;
                },
              }),
            },
            NAV_RIGHT: {
              actions: assign({
                activeCardId: ({ context }) => {
                  if (context.activeCardId === DOC_ROOT_ID) {
                    const roots = getRootCards(context.doc.cards);
                    if (roots.length > 0) {
                      return roots[0].id;
                    }
                    return context.activeCardId;
                  }
                  const children = getChildren(context.activeCardId, context.doc.cards);
                  if (children.length > 0) {
                    return children[0].id;
                  }
                  return context.activeCardId;
                },
              }),
            },
            START_EDITING: {
              target: 'editingCard',
              actions: assign({
                editingDraft: ({ context, event }) => {
                  const targetId = event.cardId || context.activeCardId;
                  if (targetId === DOC_ROOT_ID) {
                    return {
                      id: DOC_ROOT_ID,
                      title: context.doc.title,
                      body: '',
                      status: 'ready',
                      isNew: false,
                    };
                  }
                  const card = context.doc.cards[targetId];
                  if (!card) return null;
                  return {
                    id: card.id,
                    title: card.title,
                    body: card.body,
                    status: card.status,
                    role: card.role,
                    isNew: false,
                  };
                },
                activeCardId: ({ context, event }) => event.cardId || context.activeCardId,
              }),
            },
            CREATE_SIBLING: {
              guard: ({ context, event }) => (event.belowCardId || context.activeCardId) !== DOC_ROOT_ID,
              target: 'editingCard',
              actions: assign(({ context, event }) => {
                const targetCardId = event.belowCardId || context.activeCardId;
                const activeCard = context.doc.cards[targetCardId];
                const parentId = activeCard ? activeCard.parentId : null;
                const siblings = activeCard
                  ? getSiblings(activeCard.id, context.doc.cards)
                  : getRootCards(context.doc.cards);

                const existingIds = new Set(Object.keys(context.doc.cards));
                const newId = generateSlug('new-card', existingIds);

                const insertOrder = activeCard ? activeCard.order + 1 : siblings.length;

                // Shift subsequent siblings
                const updatedCards = { ...context.doc.cards };
                for (const sib of siblings) {
                  if (sib.order >= insertOrder) {
                    updatedCards[sib.id] = { ...sib, order: sib.order + 1 };
                  }
                }

                const newCard: CardNode = {
                  id: newId,
                  title: 'New Card Title',
                  body: '',
                  status: 'draft',
                  role: context.doc.mode === 'agentic' ? 'task' : undefined,
                  parentId,
                  order: insertOrder,
                  links: [],
                };
                updatedCards[newId] = newCard;

                const nextDoc = { ...context.doc, cards: updatedCards };
                return {
                  ...pushUndoSnapshot(context, nextDoc),
                  activeCardId: newId,
                  editingDraft: {
                    id: newId,
                    title: newCard.title,
                    body: newCard.body,
                    status: newCard.status,
                    role: newCard.role,
                    isNew: true,
                  },
                };
              }),
            },
            CREATE_CHILD: {
              target: 'editingCard',
              actions: assign(({ context, event }) => {
                const rawParentId = event.parentCardId || context.activeCardId;
                const isFromDocRoot = rawParentId === DOC_ROOT_ID;
                const parentCardId = isFromDocRoot ? null : rawParentId;
                const children = isFromDocRoot
                  ? getRootCards(context.doc.cards)
                  : getChildren(rawParentId, context.doc.cards);

                const existingIds = new Set(Object.keys(context.doc.cards));
                const newId = generateSlug(isFromDocRoot ? 'new-card' : 'new-child', existingIds);

                const newCard: CardNode = {
                  id: newId,
                  title: isFromDocRoot ? 'New Card Title' : 'New Child Card',
                  body: '',
                  status: 'draft',
                  role: context.doc.mode === 'agentic' ? 'task' : undefined,
                  parentId: parentCardId,
                  order: children.length,
                  links: [],
                };

                const updatedCards = { ...context.doc.cards, [newId]: newCard };
                const nextDoc = { ...context.doc, cards: updatedCards };

                return {
                  ...pushUndoSnapshot(context, nextDoc),
                  activeCardId: newId,
                  editingDraft: {
                    id: newId,
                    title: newCard.title,
                    body: newCard.body,
                    status: newCard.status,
                    role: newCard.role,
                    isNew: true,
                  },
                };
              }),
            },
            FOLLOW_LINK: {
              actions: assign({
                activeCardId: ({ context, event }) => {
                  return context.doc.cards[event.cardId] ? event.cardId : context.activeCardId;
                },
              }),
            },
            UPDATE_CARD_STATUS: {
              actions: assign(({ context, event }) => {
                const card = context.doc.cards[event.cardId];
                if (!card) return {};
                const nextDoc = {
                  ...context.doc,
                  cards: {
                    ...context.doc.cards,
                    [event.cardId]: { ...card, status: event.status },
                  },
                };
                return pushUndoSnapshot(context, nextDoc);
              }),
            },
            UPDATE_CARD_ROLE: {
              actions: assign(({ context, event }) => {
                const card = context.doc.cards[event.cardId];
                if (!card) return {};
                const nextDoc = {
                  ...context.doc,
                  cards: {
                    ...context.doc.cards,
                    [event.cardId]: { ...card, role: event.role },
                  },
                };
                return pushUndoSnapshot(context, nextDoc);
              }),
            },
            DELETE_CARD: {
              actions: assign(({ context, event }) => deleteCardFromContext(context, event.cardId)),
            },
            MOVE_CARD_ORDER: {
              actions: assign(({ context, event }) => {
                const card = context.doc.cards[event.cardId];
                if (!card) return {};
                const siblings = getSiblings(card.id, context.doc.cards);
                const currIdx = siblings.findIndex((c) => c.id === card.id);
                if (currIdx === -1) return {};

                const swapIdx = event.direction === 'up' ? currIdx - 1 : currIdx + 1;
                if (swapIdx < 0 || swapIdx >= siblings.length) return {};

                const otherCard = siblings[swapIdx];
                const updatedCards = {
                  ...context.doc.cards,
                  [card.id]: { ...card, order: otherCard.order },
                  [otherCard.id]: { ...otherCard, order: card.order },
                };

                const nextDoc = { ...context.doc, cards: updatedCards };
                return pushUndoSnapshot(context, nextDoc);
              }),
            },
            INDENT_CARD: {
              actions: assign(({ context, event }) => indentCardInContext(context, event.cardId)),
            },
            OUTDENT_CARD: {
              actions: assign(({ context, event }) => outdentCardInContext(context, event.cardId)),
            },
            SPLIT_CARD: {
              target: 'editingCard',
              actions: assign(({ context, event }) => splitCardInContext(context, event)),
            },
            MERGE_WITH_PREVIOUS: {
              actions: assign(({ context, event }) =>
                mergeCardWithPreviousInContext(context, event.cardId)
              ),
            },
            SET_DOCUMENT_MODE: {
              actions: assign(({ context, event }) => {
                const nextDoc = { ...context.doc, mode: event.mode };
                return {
                  doc: nextDoc,
                  projectWorkspace: syncOpenDocumentIntoWorkspace(context.projectWorkspace, nextDoc),
                };
              }),
            },
            SET_DOCUMENT_TITLE: {
              actions: assign(({ context, event }) => {
                const nextDoc = { ...context.doc, title: event.title };
                return pushUndoSnapshot(context, nextDoc);
              }),
            },
            LOAD_DOCUMENT: {
              actions: assign(({ context, event }) => {
                const roots = getRootCards(event.doc.cards);
                const nextWs = syncOpenDocumentIntoWorkspace(context.projectWorkspace, event.doc);
                return {
                  doc: event.doc,
                  projectWorkspace: nextWs,
                  activeCardId: roots[0]?.id || Object.keys(event.doc.cards)[0] || '',
                  past: [],
                  future: [],
                  editingDraft: null,
                };
              }),
            },
            RESET_TO_SAMPLE: {
              actions: assign(() => {
                const sample = getSampleDocument();
                const freshWs = getSampleProjectWorkspace();
                storage.saveProjectWorkspace?.(freshWs);
                return {
                  doc: sample,
                  projectWorkspace: freshWs,
                  activeCardId: 'arch-core',
                  past: [],
                  future: [],
                  editingDraft: null,
                };
              }),
            },
            OPEN_INSPECT_SLICE: {
              target: 'inspectingSlice',
              actions: assign({
                activeCardId: ({ context, event }) => event.cardId || context.activeCardId,
                inspectingTab: ({ context, event }) =>
                  event.tab || (context.doc.mode === 'agentic' ? 'agent' : 'xml'),
                inspectingScope: ({ context, event }) => {
                  const targetCardId = event.cardId || context.activeCardId;
                  return event.scope || (targetCardId === DOC_ROOT_ID ? 'all' : 'active');
                },
              }),
            },
            UPSERT_SLICE_SESSION: {
              actions: assign(({ context, event }) => {
                const nextDoc = {
                  ...context.doc,
                  sliceSessions: {
                    ...(context.doc.sliceSessions || {}),
                    [event.sliceCardId]: event.session,
                  },
                };
                return {
                  doc: nextDoc,
                  projectWorkspace: syncOpenDocumentIntoWorkspace(context.projectWorkspace, nextDoc),
                };
              }),
            },
            APPLY_SLICE_MUTATION: {
              actions: assign(({ context, event }) =>
                applySliceMutationToContext(context, event.sliceCardId, event.messageId, event.mutationId)
              ),
            },
            APPLY_ALL_SLICE_MUTATIONS: {
              actions: assign(({ context, event }) =>
                applyAllSliceMutationsToContext(context, event.sliceCardId, event.messageId)
              ),
            },
            REVIEW_SLICE_DIFF: {
              actions: assign(({ context, event }) =>
                reviewSliceDiffInContext(
                  context,
                  event.sliceCardId,
                  event.messageId,
                  event.diffId,
                  event.reviewState
                )
              ),
            },
            UPDATE_SLICE_STATUS: {
              actions: assign(({ context, event }) =>
                updateSliceStatusInContext(context, event.sliceCardId, event.status)
              ),
            },
            DECOMPOSE_APPLY: {
              actions: assign(({ context, event }) => {
                const { parentId, subCards } = event;
                const parent = context.doc.cards[parentId];
                if (!parent) return {};

                const existingChildren = getChildren(parentId, context.doc.cards);
                let nextOrder = existingChildren.length;
                const existingIds = new Set(Object.keys(context.doc.cards));
                const updatedCards = { ...context.doc.cards };

                let lastCreatedId = parentId;
                for (const sub of subCards) {
                  const id = generateSlug(sub.title || 'sub-task', existingIds);
                  updatedCards[id] = {
                    id,
                    title: sub.title,
                    body: sub.body,
                    status: 'draft',
                    role: sub.role || 'task',
                    parentId,
                    order: nextOrder++,
                    links: extractLinks(sub.body),
                  };
                  lastCreatedId = id;
                }

                const nextDoc = { ...context.doc, cards: updatedCards };
                return {
                  ...pushUndoSnapshot(context, nextDoc),
                  activeCardId: lastCreatedId,
                };
              }),
            },
          },
        },
        editingCard: {
          initial: 'typing',
          states: {
            typing: {
              on: {
                UPDATE_DRAFT: {
                  actions: assign({
                    editingDraft: ({ context, event }) => {
                      if (!context.editingDraft) return null;
                      return {
                        ...context.editingDraft,
                        title: event.title !== undefined ? event.title : context.editingDraft.title,
                        body: event.body !== undefined ? event.body : context.editingDraft.body,
                        status: event.status !== undefined ? event.status : context.editingDraft.status,
                        role: event.role !== undefined ? event.role : context.editingDraft.role,
                      };
                    },
                  }),
                },
                TRIGGER_AUTOCOMPLETE: {
                  target: 'linkAutocomplete',
                  actions: assign({
                    linkSearchQuery: ({ event }) => event.query,
                  }),
                },
              },
            },
            linkAutocomplete: {
              on: {
                UPDATE_AUTOCOMPLETE_QUERY: {
                  actions: assign({
                    linkSearchQuery: ({ event }) => event.query,
                  }),
                },
                SELECT_LINK: {
                  target: 'typing',
                  actions: assign({
                    editingDraft: ({ context, event }) => {
                      if (!context.editingDraft) return null;
                      const linkSyntax = `[[#${event.targetCardId}|${event.targetTitle}]]`;
                      const body = context.editingDraft.body;
                      const lastDoubleBracket = body.lastIndexOf('[[');
                      let newBody = body;
                      if (lastDoubleBracket !== -1) {
                        newBody = body.substring(0, lastDoubleBracket) + linkSyntax;
                      } else {
                        newBody = body + ' ' + linkSyntax;
                      }
                      return {
                        ...context.editingDraft,
                        body: newBody,
                      };
                    },
                    linkSearchQuery: () => '',
                  }),
                },
                DISMISS_AUTOCOMPLETE: {
                  target: 'typing',
                  actions: assign({
                    linkSearchQuery: () => '',
                  }),
                },
              },
            },
          },
          on: {
            COMMIT_DRAFT: {
              target: 'navigating',
              actions: assign(({ context }) => {
                const draft = context.editingDraft;
                if (!draft) return { editingDraft: null };

                if (draft.id === DOC_ROOT_ID) {
                  const newDocTitle = draft.title.trim() || context.doc.title || 'Untitled Document';
                  const nextDoc = { ...context.doc, title: newDocTitle };
                  return {
                    ...pushUndoSnapshot(context, nextDoc),
                    editingDraft: null,
                    activeCardId: DOC_ROOT_ID,
                  };
                }

                const existingCard = context.doc.cards[draft.id];
                const oldTitle = existingCard ? existingCard.title : '';
                const newTitle = draft.title.trim() || 'Untitled Card';

                const newLinks = extractLinks(draft.body);

                let updatedCards = {
                  ...context.doc.cards,
                  [draft.id]: {
                    id: draft.id,
                    title: newTitle,
                    body: draft.body,
                    status: draft.status,
                    role: draft.role,
                    parentId: existingCard ? existingCard.parentId : null,
                    order: existingCard ? existingCard.order : 0,
                    links: newLinks,
                  },
                };

                // If the title changed, automatically update display label in all referencing [[#card-id|Old Title]]
                if (oldTitle && oldTitle !== newTitle) {
                  updatedCards = updateLinkedTitles(updatedCards, draft.id, newTitle);
                }

                const nextDoc = { ...context.doc, cards: updatedCards };
                return {
                  ...pushUndoSnapshot(context, nextDoc),
                  editingDraft: null,
                  activeCardId: draft.id,
                };
              }),
            },
            SPLIT_CARD: {
              target: 'editingCard',
              actions: assign(({ context, event }) => splitCardInContext(context, event)),
            },
            MERGE_WITH_PREVIOUS: {
              target: 'navigating',
              actions: assign(({ context, event }) =>
                mergeCardWithPreviousInContext(context, event.cardId)
              ),
            },
            CANCEL_DRAFT: {
              target: 'navigating',
              actions: assign(({ context }) => {
                const draft = context.editingDraft;
                // If it was a newly created card that was cancelled and empty, clean it up
                if (draft?.isNew && !draft.body.trim() && draft.title === 'New Card Title') {
                  const updatedCards = { ...context.doc.cards };
                  delete updatedCards[draft.id];
                  const remainingRoots = getRootCards(updatedCards);
                  const nextDoc = { ...context.doc, cards: updatedCards };
                  return {
                    doc: nextDoc,
                    projectWorkspace: syncOpenDocumentIntoWorkspace(context.projectWorkspace, nextDoc),
                    editingDraft: null,
                    activeCardId: remainingRoots[0]?.id || Object.keys(updatedCards)[0] || '',
                  };
                }
                return {
                  editingDraft: null,
                };
              }),
            },
            DELETE_CARD: {
              target: 'navigating',
              actions: assign(({ context, event }) => deleteCardFromContext(context, event.cardId)),
            },
          },
        },
        inspectingSlice: {
          on: {
            CLOSE_INSPECT_SLICE: {
              target: 'navigating',
            },
            OPEN_INSPECT_SLICE: {
              actions: assign({
                activeCardId: ({ context, event }) => event.cardId || context.activeCardId,
                inspectingTab: ({ context, event }) => event.tab || context.inspectingTab,
                inspectingScope: ({ context, event }) => event.scope || context.inspectingScope,
              }),
            },
            SET_INSPECT_TAB: {
              actions: assign({
                inspectingTab: ({ event }) => event.tab,
              }),
            },
            SET_INSPECT_SCOPE: {
              actions: assign({
                inspectingScope: ({ event }) => event.scope,
              }),
            },
            SELECT_CARD: {
              actions: assign({
                activeCardId: ({ event }) => event.cardId,
              }),
            },
            UPSERT_SLICE_SESSION: {
              actions: assign(({ context, event }) => {
                const nextDoc = {
                  ...context.doc,
                  sliceSessions: {
                    ...(context.doc.sliceSessions || {}),
                    [event.sliceCardId]: event.session,
                  },
                };
                return {
                  doc: nextDoc,
                  projectWorkspace: syncOpenDocumentIntoWorkspace(context.projectWorkspace, nextDoc),
                };
              }),
            },
            APPLY_SLICE_MUTATION: {
              actions: assign(({ context, event }) =>
                applySliceMutationToContext(context, event.sliceCardId, event.messageId, event.mutationId)
              ),
            },
            APPLY_ALL_SLICE_MUTATIONS: {
              actions: assign(({ context, event }) =>
                applyAllSliceMutationsToContext(context, event.sliceCardId, event.messageId)
              ),
            },
            REVIEW_SLICE_DIFF: {
              actions: assign(({ context, event }) =>
                reviewSliceDiffInContext(
                  context,
                  event.sliceCardId,
                  event.messageId,
                  event.diffId,
                  event.reviewState
                )
              ),
            },
            UPDATE_SLICE_STATUS: {
              actions: assign(({ context, event }) =>
                updateSliceStatusInContext(context, event.sliceCardId, event.status)
              ),
            },
            DELETE_CARD: {
              actions: assign(({ context, event }) => deleteCardFromContext(context, event.cardId)),
            },
          },
        },
      },
    },
    documentSync: {
      initial: 'clean',
      states: {
        clean: {
          on: {
            'COMMIT_DRAFT': { target: 'dirty' },
            'UPDATE_CARD_STATUS': { target: 'dirty' },
            'UPDATE_CARD_ROLE': { target: 'dirty' },
            'DELETE_CARD': { target: 'dirty' },
            'MOVE_CARD_ORDER': { target: 'dirty' },
            'INDENT_CARD': { target: 'dirty' },
            'OUTDENT_CARD': { target: 'dirty' },
            'SPLIT_CARD': { target: 'dirty' },
            'MERGE_WITH_PREVIOUS': { target: 'dirty' },
            'UNDO': { target: 'dirty' },
            'REDO': { target: 'dirty' },
            'SET_DOCUMENT_MODE': { target: 'dirty' },
            'SET_DOCUMENT_TITLE': { target: 'dirty' },
            'LOAD_DOCUMENT': { target: 'dirty' },
            'RESET_TO_SAMPLE': { target: 'dirty' },
            'DECOMPOSE_APPLY': { target: 'dirty' },
            'UPSERT_SLICE_SESSION': { target: 'dirty' },
            'APPLY_SLICE_MUTATION': { target: 'dirty' },
            'APPLY_ALL_SLICE_MUTATIONS': { target: 'dirty' },
            'REVIEW_SLICE_DIFF': { target: 'dirty' },
            'UPDATE_SLICE_STATUS': { target: 'dirty' },
          },
        },
        dirty: {
          after: {
            300: {
              target: 'saving',
            },
          },
          on: {
            'COMMIT_DRAFT': { target: 'dirty', reenter: true },
            'UPDATE_CARD_STATUS': { target: 'dirty', reenter: true },
            'UPDATE_CARD_ROLE': { target: 'dirty', reenter: true },
            'DELETE_CARD': { target: 'dirty', reenter: true },
            'MOVE_CARD_ORDER': { target: 'dirty', reenter: true },
            'INDENT_CARD': { target: 'dirty', reenter: true },
            'OUTDENT_CARD': { target: 'dirty', reenter: true },
            'SPLIT_CARD': { target: 'dirty', reenter: true },
            'MERGE_WITH_PREVIOUS': { target: 'dirty', reenter: true },
            'UNDO': { target: 'dirty', reenter: true },
            'REDO': { target: 'dirty', reenter: true },
            'SET_DOCUMENT_MODE': { target: 'dirty', reenter: true },
            'SET_DOCUMENT_TITLE': { target: 'dirty', reenter: true },
            'LOAD_DOCUMENT': { target: 'dirty', reenter: true },
            'RESET_TO_SAMPLE': { target: 'dirty', reenter: true },
            'DECOMPOSE_APPLY': { target: 'dirty', reenter: true },
            'UPSERT_SLICE_SESSION': { target: 'dirty', reenter: true },
            'APPLY_SLICE_MUTATION': { target: 'dirty', reenter: true },
            'APPLY_ALL_SLICE_MUTATIONS': { target: 'dirty', reenter: true },
            'REVIEW_SLICE_DIFF': { target: 'dirty', reenter: true },
            'UPDATE_SLICE_STATUS': { target: 'dirty', reenter: true },
          },
        },
        saving: {
          entry: ['persistToStorage', assign({ lastSavedAt: () => Date.now() })],
          always: {
            target: 'clean',
          },
        },
      },
    },
  },
});

function applySliceMutationToContext(
  context: WorkspaceContext,
  sliceCardId: string,
  messageId: string,
  mutationId: string
): Partial<WorkspaceContext> {
  const session = context.doc.sliceSessions?.[sliceCardId];
  if (!session) return {};

  const targetMsg = session.messages.find((m) => m.id === messageId);
  const mutation = targetMsg?.specMutations?.find((mut) => mut.id === mutationId);
  if (!mutation || mutation.applied) return {};

  let updatedCards = { ...context.doc.cards };

  if (mutation.type === 'create_child') {
    const isFromDocRoot = mutation.targetCardId === DOC_ROOT_ID || !updatedCards[mutation.targetCardId];
    const parentId = isFromDocRoot ? null : mutation.targetCardId;
    const children = isFromDocRoot
      ? getRootCards(updatedCards)
      : getChildren(mutation.targetCardId, updatedCards);

    const existingIds = new Set(Object.keys(updatedCards));
    const newId = generateSlug(mutation.title || 'slice-spec', existingIds);

    updatedCards[newId] = {
      id: newId,
      title: mutation.title,
      body: mutation.body,
      status: mutation.status || 'ready',
      role: mutation.role || 'task',
      parentId,
      order: children.length,
      links: extractLinks(mutation.body),
    };
  } else if (mutation.type === 'update_card') {
    const existing = updatedCards[mutation.targetCardId];
    if (existing) {
      const oldTitle = existing.title;
      const newTitle = mutation.title.trim() || existing.title;
      const mergedBody = existing.body.includes(mutation.body)
        ? existing.body
        : `${existing.body.trim()}\n\n> **Slice Delta Note**: ${mutation.body.trim()}`.trim();

      updatedCards[existing.id] = {
        ...existing,
        title: newTitle,
        body: mergedBody,
        status: mutation.status || existing.status,
        role: mutation.role || existing.role,
        links: extractLinks(mergedBody),
      };

      if (oldTitle !== newTitle) {
        updatedCards = updateLinkedTitles(updatedCards, existing.id, newTitle);
      }
    }
  }

  const updatedMessages = session.messages.map((msg) => {
    if (msg.id !== messageId || !msg.specMutations) return msg;
    return {
      ...msg,
      specMutations: msg.specMutations.map((mut) =>
        mut.id === mutationId ? { ...mut, applied: true } : mut
      ),
    };
  });

  const nextDoc: DocumentState = {
    ...context.doc,
    cards: updatedCards,
    sliceSessions: {
      ...(context.doc.sliceSessions || {}),
      [sliceCardId]: {
        ...session,
        updatedAt: 'Just now',
        messages: updatedMessages,
      },
    },
  };

  return pushUndoSnapshot(context, nextDoc);
}

function applyAllSliceMutationsToContext(
  context: WorkspaceContext,
  sliceCardId: string,
  messageId: string
): Partial<WorkspaceContext> {
  const session = context.doc.sliceSessions?.[sliceCardId];
  if (!session) return {};

  const targetMsg = session.messages.find((m) => m.id === messageId);
  if (!targetMsg?.specMutations || targetMsg.specMutations.length === 0) return {};

  let nextContext: WorkspaceContext = context;
  for (const mut of targetMsg.specMutations) {
    if (!mut.applied) {
      const partial = applySliceMutationToContext(
        nextContext,
        sliceCardId,
        messageId,
        mut.id
      );
      if (partial.doc) {
        nextContext = { ...nextContext, doc: partial.doc };
      }
    }
  }

  return pushUndoSnapshot(context, nextContext.doc);
}

function reviewSliceDiffInContext(
  context: WorkspaceContext,
  sliceCardId: string,
  messageId: string,
  diffId: string,
  reviewState: 'pending' | 'approved' | 'changes_requested'
): Partial<WorkspaceContext> {
  const session = context.doc.sliceSessions?.[sliceCardId];
  if (!session) return {};

  const updatedMessages = session.messages.map((msg) => {
    if (msg.id !== messageId || !msg.fileDiffs) return msg;
    return {
      ...msg,
      fileDiffs: msg.fileDiffs.map((d) =>
        d.id === diffId ? { ...d, reviewState } : d
      ),
    };
  });

  const nextDoc: DocumentState = {
    ...context.doc,
    sliceSessions: {
      ...(context.doc.sliceSessions || {}),
      [sliceCardId]: {
        ...session,
        updatedAt: 'Just now',
        messages: updatedMessages,
      },
    },
  };

  return {
    doc: nextDoc,
    projectWorkspace: syncOpenDocumentIntoWorkspace(context.projectWorkspace, nextDoc),
  };
}

function updateSliceStatusInContext(
  context: WorkspaceContext,
  sliceCardId: string,
  status: SliceSessionStatus
): Partial<WorkspaceContext> {
  const session = context.doc.sliceSessions?.[sliceCardId];
  if (!session) return {};

  const updatedCards = { ...context.doc.cards };
  if (sliceCardId !== DOC_ROOT_ID && updatedCards[sliceCardId]) {
    const mappedCardStatus: CardStatus =
      status === 'merged'
        ? 'done'
        : status === 'in_review' || status === 'running'
        ? 'in-progress'
        : status === 'blocked'
        ? 'blocked'
        : updatedCards[sliceCardId].status;

    updatedCards[sliceCardId] = {
      ...updatedCards[sliceCardId],
      status: mappedCardStatus,
    };
  }

  const nextDoc: DocumentState = {
    ...context.doc,
    cards: updatedCards,
    sliceSessions: {
      ...(context.doc.sliceSessions || {}),
      [sliceCardId]: {
        ...session,
        status,
        updatedAt: 'Just now',
      },
    },
  };

  return pushUndoSnapshot(context, nextDoc);
}
