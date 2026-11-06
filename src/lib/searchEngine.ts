import {
  CardNode,
  CardRole,
  CardStatus,
  DocumentState,
  ProjectWorkspaceState,
} from '../types';
import { getProjectNodePathString } from './projectWorkspace';

export interface SearchFilterOptions {
  roleFilter?: 'all' | CardRole;
  statusFilter?: 'all' | CardStatus;
  documentNodeId?: string;
  documentName?: string;
  documentPath?: string;
  documentTitle?: string;
}

export interface DocumentSearchResult {
  cardId: string;
  title: string;
  body: string;
  status: CardStatus;
  role: CardRole;
  columnDepth: number;
  hierarchicalNumber: string;
  ancestorBreadcrumbs: Array<{ id: string; title: string }>;
  matchedFields: Array<'title' | 'id' | 'body' | 'link' | 'status' | 'role' | 'number'>;
  snippet: string;
  score: number;
  treeOrderIndex: number;
  documentNodeId?: string;
  documentName?: string;
  documentPath?: string;
  documentTitle?: string;
}

interface IndexedCardMeta {
  card: CardNode;
  columnDepth: number;
  hierarchicalNumber: string;
  ancestorBreadcrumbs: Array<{ id: string; title: string }>;
  treeOrderIndex: number;
}

/**
 * Traverses the document card dictionary in deterministic depth-first order
 * (sorted by `order` at each level) and computes hierarchical numbers (e.g. "1", "1.1", "2.1.1"),
 * column depths (1-based), and ancestor lineages.
 */
export function buildDocumentCardIndex(cards: Record<string, CardNode>): IndexedCardMeta[] {
  const childrenByParent: Record<string, CardNode[]> = {};
  const ROOT_KEY = '__root__';

  for (const card of Object.values(cards)) {
    const parentKey = card.parentId && cards[card.parentId] ? card.parentId : ROOT_KEY;
    if (!childrenByParent[parentKey]) {
      childrenByParent[parentKey] = [];
    }
    childrenByParent[parentKey].push(card);
  }

  for (const list of Object.values(childrenByParent)) {
    list.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  }

  const results: IndexedCardMeta[] = [];
  const visited = new Set<string>();

  const walk = (
    parentKey: string,
    depth: number,
    prefix: string,
    ancestors: Array<{ id: string; title: string }>
  ) => {
    const children = childrenByParent[parentKey] || [];
    children.forEach((child, idx) => {
      if (visited.has(child.id)) return;
      visited.add(child.id);

      const num = prefix ? `${prefix}.${idx + 1}` : `${idx + 1}`;
      results.push({
        card: child,
        columnDepth: depth,
        hierarchicalNumber: num,
        ancestorBreadcrumbs: ancestors,
        treeOrderIndex: results.length,
      });

      walk(child.id, depth + 1, num, [...ancestors, { id: child.id, title: child.title }]);
    });
  };

  walk(ROOT_KEY, 1, '', []);

  // Include any orphaned cards if present
  for (const card of Object.values(cards)) {
    if (!visited.has(card.id)) {
      visited.add(card.id);
      results.push({
        card,
        columnDepth: 1,
        hierarchicalNumber: `${results.length + 1}`,
        ancestorBreadcrumbs: [],
        treeOrderIndex: results.length,
      });
    }
  }

  return results;
}

/**
 * Strips common Markdown formatting noise from a body excerpt while keeping readable text
 * and `[[#id|Title]]` cross-reference labels intact.
 */
export function cleanMarkdownForSnippet(raw: string): string {
  return raw
    .replace(/\[\[#([^|\]]+)\|([^\]]+)\]\]/g, '$2 (#$1)')
    .replace(/\[\[#([^\]]+)\]\]/g, '#$1')
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```\w*\n?/g, '').trim())
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Builds a contextual snippet around the first matched query token in the card body.
 */
export function buildContextualSnippet(
  body: string,
  tokens: string[],
  maxLength = 150
): string {
  const cleaned = cleanMarkdownForSnippet(body);
  if (!cleaned) return '';

  if (tokens.length === 0) {
    return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength).trimEnd()}…` : cleaned;
  }

  const lowerCleaned = cleaned.toLowerCase();
  let firstMatchIdx = -1;
  for (const token of tokens) {
    const idx = lowerCleaned.indexOf(token);
    if (idx !== -1 && (firstMatchIdx === -1 || idx < firstMatchIdx)) {
      firstMatchIdx = idx;
    }
  }

  if (firstMatchIdx === -1 || cleaned.length <= maxLength) {
    return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength).trimEnd()}…` : cleaned;
  }

  const halfWindow = Math.floor(maxLength / 2);
  const start = Math.max(0, firstMatchIdx - halfWindow);
  const end = Math.min(cleaned.length, start + maxLength);
  const adjustedStart = Math.max(0, end - maxLength);

  const prefix = adjustedStart > 0 ? '…' : '';
  const suffix = end < cleaned.length ? '…' : '';
  return `${prefix}${cleaned.slice(adjustedStart, end).trim()}${suffix}`;
}

/**
 * Searches all cards within a single document and returns ranked `DocumentSearchResult` items.
 * When `query` is blank, returns all cards matching `roleFilter` and `statusFilter` in
 * natural document outline order so the user can browse sections as a quick table of contents.
 */
export function searchDocumentCards(
  cards: Record<string, CardNode>,
  query: string,
  options: SearchFilterOptions = {}
): DocumentSearchResult[] {
  const {
    roleFilter = 'all',
    statusFilter = 'all',
    documentNodeId,
    documentName,
    documentPath,
    documentTitle,
  } = options;

  const indexed = buildDocumentCardIndex(cards);
  const normalizedQuery = query.trim().toLowerCase();
  const rawTokens = normalizedQuery
    .split(/\s+/)
    .map((t) => t.replace(/^#/, '').trim())
    .filter(Boolean);

  const results: DocumentSearchResult[] = [];

  for (const item of indexed) {
    const { card, columnDepth, hierarchicalNumber, ancestorBreadcrumbs, treeOrderIndex } = item;
    const cardRole: CardRole = card.role || 'spec';

    if (roleFilter !== 'all' && cardRole !== roleFilter) {
      continue;
    }
    if (statusFilter !== 'all' && card.status !== statusFilter) {
      continue;
    }

    // Empty query: return cards in natural outline order
    if (rawTokens.length === 0) {
      results.push({
        cardId: card.id,
        title: card.title,
        body: card.body,
        status: card.status,
        role: cardRole,
        columnDepth,
        hierarchicalNumber,
        ancestorBreadcrumbs,
        matchedFields: [],
        snippet: buildContextualSnippet(card.body, []),
        score: 1000 - treeOrderIndex,
        treeOrderIndex,
        documentNodeId,
        documentName,
        documentPath,
        documentTitle,
      });
      continue;
    }

    const titleLower = card.title.toLowerCase();
    const idLower = card.id.toLowerCase();
    const bodyLower = card.body.toLowerCase();
    const numLower = hierarchicalNumber.toLowerCase();
    const statusLower = card.status.toLowerCase();
    const roleLower = cardRole.toLowerCase();
    const ancestorTextLower = ancestorBreadcrumbs
      .map((a) => a.title.toLowerCase())
      .join(' ');
    const docTitleLower = (documentTitle || '').toLowerCase();
    const docNameLower = (documentName || '').toLowerCase();

    // Every query token must match at least one searchable field
    let allTokensMatched = true;
    let score = 0;
    const matchedFieldsSet = new Set<
      'title' | 'id' | 'body' | 'link' | 'status' | 'role' | 'number'
    >();

    for (const token of rawTokens) {
      let tokenMatched = false;

      if (idLower === token) {
        score += 140;
        matchedFieldsSet.add('id');
        tokenMatched = true;
      } else if (idLower.startsWith(token)) {
        score += 100;
        matchedFieldsSet.add('id');
        tokenMatched = true;
      } else if (idLower.includes(token)) {
        score += 75;
        matchedFieldsSet.add('id');
        tokenMatched = true;
      }

      if (numLower === token || numLower.startsWith(token)) {
        score += 110;
        matchedFieldsSet.add('number');
        tokenMatched = true;
      }

      if (titleLower === token) {
        score += 150;
        matchedFieldsSet.add('title');
        tokenMatched = true;
      } else if (titleLower.startsWith(token)) {
        score += 115;
        matchedFieldsSet.add('title');
        tokenMatched = true;
      } else if (titleLower.includes(token)) {
        score += 85;
        matchedFieldsSet.add('title');
        tokenMatched = true;
      }

      if (bodyLower.includes(`[[#${token}`) || bodyLower.includes(token)) {
        if (bodyLower.includes(`[[#`) && bodyLower.includes(token)) {
          const linkRegex = /\[\[#([^\]]+)\]\]/gi;
          let m: RegExpExecArray | null;
          while ((m = linkRegex.exec(card.body)) !== null) {
            if (m[1].toLowerCase().includes(token)) {
              score += 55;
              matchedFieldsSet.add('link');
              tokenMatched = true;
              break;
            }
          }
        }
        if (bodyLower.includes(token)) {
          score += 35;
          matchedFieldsSet.add('body');
          tokenMatched = true;
        }
      }

      if (statusLower === token) {
        score += 40;
        matchedFieldsSet.add('status');
        tokenMatched = true;
      }

      if (roleLower === token) {
        score += 40;
        matchedFieldsSet.add('role');
        tokenMatched = true;
      }

      if (ancestorTextLower.includes(token)) {
        score += 20;
        tokenMatched = true;
      }

      if (docTitleLower.includes(token) || docNameLower.includes(token)) {
        score += 15;
        tokenMatched = true;
      }

      if (!tokenMatched) {
        allTokensMatched = false;
        break;
      }
    }

    if (!allTokensMatched) {
      continue;
    }

    // Bonus for full phrase match in title or body
    if (rawTokens.length > 1) {
      if (titleLower.includes(normalizedQuery)) {
        score += 60;
      }
      if (bodyLower.includes(normalizedQuery)) {
        score += 25;
      }
    }

    // Slight preference for shallower top-level headings when scores are close
    score += Math.max(0, 10 - columnDepth * 2);

    results.push({
      cardId: card.id,
      title: card.title,
      body: card.body,
      status: card.status,
      role: cardRole,
      columnDepth,
      hierarchicalNumber,
      ancestorBreadcrumbs,
      matchedFields: Array.from(matchedFieldsSet),
      snippet: buildContextualSnippet(card.body, rawTokens),
      score,
      treeOrderIndex,
      documentNodeId,
      documentName,
      documentPath,
      documentTitle,
    });
  }

  if (rawTokens.length > 0) {
    results.sort((a, b) => b.score - a.score || a.treeOrderIndex - b.treeOrderIndex);
  }

  return results;
}

/**
 * Searches across all specification documents in the ProjectWorkspaceState.
 * Uses `activeDocumentState` for `workspace.openDocumentNodeId` so live unsaved changes
 * in the currently open document are always reflected.
 */
export function searchWorkspaceDocuments(
  workspace: ProjectWorkspaceState,
  activeDocumentState: DocumentState,
  query: string,
  options: Omit<SearchFilterOptions, 'documentNodeId' | 'documentName' | 'documentPath' | 'documentTitle'> = {}
): DocumentSearchResult[] {
  const docNodes = Object.values(workspace.nodes)
    .filter((n) => n.type === 'document')
    .sort((a, b) => {
      // Prioritize currently open document first
      if (a.id === workspace.openDocumentNodeId) return -1;
      if (b.id === workspace.openDocumentNodeId) return 1;
      return a.order - b.order || a.name.localeCompare(b.name);
    });

  const combined: DocumentSearchResult[] = [];

  for (const docNode of docNodes) {
    const isCurrentDoc = docNode.id === workspace.openDocumentNodeId;
    const docState = isCurrentDoc ? activeDocumentState : docNode.document;
    if (!docState) continue;

    const docPath = getProjectNodePathString(docNode.id, workspace.nodes);
    const docResults = searchDocumentCards(docState.cards, query, {
      ...options,
      documentNodeId: docNode.id,
      documentName: docNode.name,
      documentPath: docPath,
      documentTitle: docState.title,
    });

    // Give a small boost to matches inside the currently open specification
    for (const res of docResults) {
      if (isCurrentDoc && query.trim().length > 0) {
        res.score += 12;
      }
      combined.push(res);
    }
  }

  if (query.trim().length > 0) {
    combined.sort((a, b) => b.score - a.score || a.treeOrderIndex - b.treeOrderIndex);
  }

  return combined;
}
