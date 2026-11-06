import { describe, it, expect } from 'vitest';
import { getSampleDocument } from '../../lib/sampleDocument';
import { getSampleProjectWorkspace } from '../../lib/projectWorkspace';
import {
  buildDocumentCardIndex,
  searchDocumentCards,
  searchWorkspaceDocuments,
} from '../../lib/searchEngine';

describe('Document & Workspace Section Search Engine', () => {
  it('computes deterministic hierarchical numbers, column depths, and ancestor breadcrumbs', () => {
    const doc = getSampleDocument();
    const index = buildDocumentCardIndex(doc.cards);

    expect(index.length).toBe(Object.keys(doc.cards).length);

    const archCore = index.find((item) => item.card.id === 'arch-core');
    expect(archCore).toBeDefined();
    expect(archCore?.columnDepth).toBe(1);
    expect(archCore?.hierarchicalNumber).toBe('1');
    expect(archCore?.ancestorBreadcrumbs).toEqual([]);

    const navActor = index.find((item) => item.card.id === 'nav-actor');
    expect(navActor).toBeDefined();
    expect(navActor?.columnDepth).toBe(3);
    expect(navActor?.hierarchicalNumber).toBe('1.1.1');
    expect(navActor?.ancestorBreadcrumbs.map((a) => a.id)).toEqual([
      'arch-core',
      'state-orchestration',
    ]);
  });

  it('returns all sections in outline order when query is empty and respects role/status filters', () => {
    const doc = getSampleDocument();
    const allResults = searchDocumentCards(doc.cards, '');
    expect(allResults.length).toBe(Object.keys(doc.cards).length);
    expect(allResults[0].cardId).toBe('arch-core');

    const constraintResults = searchDocumentCards(doc.cards, '', {
      roleFilter: 'constraint',
    });
    expect(constraintResults.length).toBeGreaterThan(0);
    expect(constraintResults.every((r) => r.role === 'constraint')).toBe(true);

    const inProgressResults = searchDocumentCards(doc.cards, '', {
      statusFilter: 'in-progress',
    });
    expect(inProgressResults.length).toBeGreaterThan(0);
    expect(inProgressResults.every((r) => r.status === 'in-progress')).toBe(true);
  });

  it('ranks exact card IDs, hierarchical numbers, titles, and body matches accurately', () => {
    const doc = getSampleDocument();

    // Search by #card-id slug
    const bySlug = searchDocumentCards(doc.cards, '#context-slicer');
    expect(bySlug.length).toBeGreaterThan(0);
    expect(bySlug[0].cardId).toBe('context-slicer');
    expect(bySlug[0].matchedFields).toContain('id');

    // Search by section number
    const byNumber = searchDocumentCards(doc.cards, '2.1');
    expect(byNumber.length).toBeGreaterThan(0);
    expect(byNumber[0].hierarchicalNumber.startsWith('2.1')).toBe(true);

    // Search by multi-word content query
    const byKeyword = searchDocumentCards(doc.cards, 'DeepSeek V4');
    expect(byKeyword.length).toBeGreaterThan(0);
    expect(byKeyword.some((r) => r.cardId === 'slice-worktree-studio')).toBe(true);
  });

  it('searches across all project specifications when workspace scope is selected', () => {
    const workspace = getSampleProjectWorkspace();
    const activeDoc = getSampleDocument();

    const results = searchWorkspaceDocuments(workspace, activeDoc, 'Tauri v2');
    expect(results.length).toBeGreaterThanOrEqual(2);

    const matchedDocs = new Set(results.map((r) => r.documentName));
    expect(matchedDocs.has('SPECIFICATION.md')).toBe(true);
    expect(matchedDocs.has('native-file-picker-bridge.md')).toBe(true);
  });
});
