import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useCanvasLayout } from '../../features/outliner/canvas/useCanvasLayout';
import { CardNode, DOC_ROOT_ID } from '../../types';

describe('useCanvasLayout Feature', () => {
  const cards: Record<string, CardNode> = {
    root1: {
      id: 'root1',
      title: 'Root 1',
      body: 'Root description',
      status: 'ready',
      parentId: null,
      order: 0,
      links: [],
    },
    root2: {
      id: 'root2',
      title: 'Root 2',
      body: 'Second root',
      status: 'draft',
      parentId: null,
      order: 1,
      links: [],
    },
    child1: {
      id: 'child1',
      title: 'Child 1',
      body: 'Child of root1',
      status: 'in-progress',
      parentId: 'root1',
      order: 0,
      links: [],
    },
  };

  it('computes full-tree columns with Document Root in Column 0 by default', () => {
    const { result } = renderHook(() =>
      useCanvasLayout({
        documentTitle: 'My Blueprint',
        cards,
        activeCardId: 'child1',
        activeLineage: ['root1', 'child1'],
        cardHeights: { [DOC_ROOT_ID]: 100, root1: 100, root2: 100, child1: 100 },
        depthMap: { root1: 0, root2: 0, child1: 1 },
        maxTreeDepth: 1,
      })
    );

    const columns = result.current;
    expect(columns.length).toBeGreaterThanOrEqual(3);
    expect(columns[0].cards.map((c) => c.id)).toEqual([DOC_ROOT_ID]);
    expect(columns[0].cards[0].title).toBe('My Blueprint');
    expect(columns[1].cards.map((c) => c.id)).toEqual(['root1', 'root2']);
    expect(columns[2].cards.map((c) => c.id)).toEqual(['child1']);
    expect(columns[0].columnIndex).toBe(0);
    expect(columns[1].columnIndex).toBe(1);
    expect(columns[0].colShift).toBeGreaterThanOrEqual(0);
  });

  it('maintains horizontal left-to-right lineage alignment when switching focus from 1.1.3 to 1.2.1', () => {
    const branchCards: Record<string, CardNode> = {
      'arch-core': {
        id: 'arch-core',
        title: '1. Spatial Outliner',
        body: 'Root domain',
        status: 'done',
        parentId: null,
        order: 0,
        links: [],
      },
      'state-orchestration': {
        id: 'state-orchestration',
        title: '1.1 Statechart Orchestration',
        body: 'Col 2 first branch',
        status: 'done',
        parentId: 'arch-core',
        order: 0,
        links: [],
      },
      'document-modes': {
        id: 'document-modes',
        title: '1.2 Document Modes',
        body: 'Col 2 second branch',
        status: 'done',
        parentId: 'arch-core',
        order: 1,
        links: [],
      },
      'nav-actor': {
        id: 'nav-actor',
        title: '1.1.1 Nav Actor',
        body: 'Leaf 1',
        status: 'done',
        parentId: 'state-orchestration',
        order: 0,
        links: [],
      },
      'editor-machine': {
        id: 'editor-machine',
        title: '1.1.2 Editor Machine',
        body: 'Leaf 2',
        status: 'done',
        parentId: 'state-orchestration',
        order: 1,
        links: [],
      },
      'section-search': {
        id: 'section-search',
        title: '1.1.3 Section Search',
        body: 'Leaf 3',
        status: 'done',
        parentId: 'state-orchestration',
        order: 2,
        links: [],
      },
      'seamless-reader': {
        id: 'seamless-reader',
        title: '1.2.1 Seamless Reader',
        body: 'First child of 1.2',
        status: 'done',
        parentId: 'document-modes',
        order: 0,
        links: [],
      },
      'skeuomorphic-design': {
        id: 'skeuomorphic-design',
        title: '1.2.2 Paper Aesthetics',
        body: 'Second child of 1.2',
        status: 'done',
        parentId: 'document-modes',
        order: 1,
        links: [],
      },
      'workspace-sidebar-nav': {
        id: 'workspace-sidebar-nav',
        title: '1.2.3 Left Sidebar',
        body: 'Third child of 1.2',
        status: 'done',
        parentId: 'document-modes',
        order: 2,
        links: [],
      },
    };

    const depthMap = {
      'arch-core': 0,
      'state-orchestration': 1,
      'document-modes': 1,
      'nav-actor': 2,
      'editor-machine': 2,
      'section-search': 2,
      'seamless-reader': 2,
      'skeuomorphic-design': 2,
      'workspace-sidebar-nav': 2,
    };

    // Focus 1.2.1 (seamless-reader)
    const { result } = renderHook(() =>
      useCanvasLayout({
        documentTitle: 'Sakuban Spec',
        cards: branchCards,
        activeCardId: 'seamless-reader',
        activeLineage: ['arch-core', 'document-modes', 'seamless-reader'],
        cardHeights: {
          [DOC_ROOT_ID]: 110,
          'arch-core': 130,
          'state-orchestration': 130,
          'document-modes': 130,
          'nav-actor': 130,
          'editor-machine': 130,
          'section-search': 130,
          'seamless-reader': 130,
          'skeuomorphic-design': 130,
          'workspace-sidebar-nav': 130,
        },
        depthMap,
        maxTreeDepth: 2,
      })
    );

    const cols = result.current;
    const col1RootCenter =
      cols[1].colShift + cols[1].localPositions['arch-core'].center;
    const col2ParentCenter =
      cols[2].colShift + cols[2].localPositions['document-modes'].center;
    const col3TargetCenter =
      cols[3].colShift + cols[3].localPositions['seamless-reader'].center;

    // 1. (Col 1), 1.2 (Col 2), and 1.2.1 (Col 3) must share the same horizontal center axis
    expect(Math.abs(col1RootCenter - col2ParentCenter)).toBeLessThanOrEqual(2);
    expect(Math.abs(col2ParentCenter - col3TargetCenter)).toBeLessThanOrEqual(2);
  });
});
