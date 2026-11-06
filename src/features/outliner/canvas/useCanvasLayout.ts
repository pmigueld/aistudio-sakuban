import { useMemo } from 'react';
import { CardNode, DOC_ROOT_ID } from '../../../types';
import { getChildren, getRootCards } from '../../../machines/workspaceMachine';

export interface PreparedColumn {
  columnIndex: number;
  columnTitle: string;
  parentCard: CardNode | null;
  cards: CardNode[];
  localPositions: Record<string, { top: number; bottom: number; center: number }>;
  totalHeight: number;
  rawShift: number;
  colShift: number;
}

export function useCanvasLayout(params: {
  documentTitle?: string;
  cards: Record<string, CardNode>;
  activeCardId: string;
  activeLineage: string[];
  cardHeights: Record<string, number>;
  depthMap: Record<string, number>;
  maxTreeDepth: number;
  focusBranchOnly?: boolean;
}): PreparedColumn[] {
  const {
    documentTitle = 'Untitled Document',
    cards,
    activeCardId,
    activeLineage,
    cardHeights,
    depthMap,
    maxTreeDepth,
    focusBranchOnly = false,
  } = params;

  return useMemo(() => {
    const getCardH = (id: string) => cardHeights[id] || 110;

    const getLocalPositions = (cardsList: CardNode[]) => {
      const positions: Record<string, { top: number; bottom: number; center: number }> = {};
      let currentTop = 0;
      for (let idx = 0; idx < cardsList.length; idx++) {
        const c = cardsList[idx];
        const h = getCardH(c.id);
        const top = currentTop;
        const bottom = top + h;
        const center = top + h / 2;
        positions[c.id] = { top, bottom, center };
        currentTop = bottom - 1; // 1px border snap overlap
      }
      const totalHeight = cardsList.length > 0 ? currentTop + 1 : 80;
      return { positions, totalHeight };
    };

    const docRootCard: CardNode = {
      id: DOC_ROOT_ID,
      title: documentTitle,
      body: '',
      status: 'ready',
      parentId: null,
      order: 0,
      links: [],
    };

    const docRootPos = getLocalPositions([docRootCard]);
    const preparedCols: PreparedColumn[] = [
      {
        columnIndex: 0,
        columnTitle: 'Document Root',
        parentCard: null,
        cards: [docRootCard],
        localPositions: docRootPos.positions,
        totalHeight: docRootPos.totalHeight,
        rawShift: 0,
        colShift: 0,
      },
    ];

    const rootCards = getRootCards(cards);
    const rootPos = getLocalPositions(rootCards);
    const docRootCenter = docRootPos.positions[DOC_ROOT_ID]?.center ?? docRootPos.totalHeight / 2;
    const activeRootId = activeLineage[0] || null;

    let col1RawShift: number;
    if (activeRootId && rootPos.positions[activeRootId]) {
      col1RawShift = docRootCenter - rootPos.positions[activeRootId].center;
    } else if (rootCards.length > 0) {
      const firstRootCenter = rootPos.positions[rootCards[0].id]?.center ?? 0;
      const groupCenter = rootPos.totalHeight / 2;
      col1RawShift = docRootCenter - Math.min(groupCenter, firstRootCenter + 100);
    } else {
      col1RawShift = docRootCenter - rootPos.totalHeight / 2;
    }

    preparedCols.push({
      columnIndex: 1,
      columnTitle: 'Root Specifications',
      parentCard: docRootCard,
      cards: rootCards,
      localPositions: rootPos.positions,
      totalHeight: rootPos.totalHeight,
      rawShift: col1RawShift,
      colShift: 0,
    });

    // Helper to check if a card is a descendant of a given ancestor
    const isDescendantOf = (cardId: string, ancestorId: string): boolean => {
      let curr = cards[cardId];
      const visited = new Set<string>();
      while (curr && curr.parentId && !visited.has(curr.id)) {
        visited.add(curr.id);
        if (curr.parentId === ancestorId) return true;
        curr = cards[curr.parentId];
      }
      return false;
    };

    // Full Tree View vs. Zen Branch-Only Focus View
    const numLevels = focusBranchOnly
      ? Math.max(1, activeLineage.length)
      : Math.max(1, maxTreeDepth);

    for (let depth = 1; depth <= numLevels; depth++) {
      const prevCol = preparedCols[depth];
      const prevCards = prevCol.cards;

      const activeParentId = activeLineage[depth - 1] || null;
      const activeCardInColId = activeLineage[depth] || null;
      const activeParent = activeParentId ? cards[activeParentId] || null : null;

      const colCards: CardNode[] = [];
      if (focusBranchOnly) {
        if (activeParentId) {
          colCards.push(...getChildren(activeParentId, cards));
        }
      } else {
        for (const p of prevCards) {
          const children = getChildren(p.id, cards);
          colCards.push(...children);
        }
      }

      if (focusBranchOnly && colCards.length === 0 && depth > activeLineage.length) {
        break;
      }

      const colPos = getLocalPositions(colCards);

      let rawShift = prevCol.rawShift;

      if (activeParentId && prevCol.localPositions[activeParentId]) {
        const parentGlobalCenter =
          prevCol.rawShift + prevCol.localPositions[activeParentId].center;

        if (activeCardInColId && colPos.positions[activeCardInColId]) {
          // Direct horizontal lineage alignment: keep [Root -> Parent -> Active Child] on the same reading axis
          rawShift = parentGlobalCenter - colPos.positions[activeCardInColId].center;
        } else {
          const activeChildren = getChildren(activeParentId, cards);
          if (activeChildren.length > 0) {
            const firstChild = activeChildren[0];
            const lastChild = activeChildren[activeChildren.length - 1];
            const firstPos = colPos.positions[firstChild.id];
            const lastPos = colPos.positions[lastChild.id];
            const top = firstPos?.top ?? 0;
            const bottom = lastPos?.bottom ?? colPos.totalHeight;
            const groupCenter = (top + bottom) / 2;
            const firstCenter = firstPos?.center ?? groupCenter;
            const targetAnchor = Math.min(groupCenter, firstCenter + 100);
            rawShift = parentGlobalCenter - targetAnchor;
          } else {
            rawShift = parentGlobalCenter - colPos.totalHeight / 2;
          }
        }
      } else if (activeCardId !== DOC_ROOT_ID && colCards.length > 0) {
        // When an earlier ancestor column is focused, align its descendant subgroup in this column
        const branchCards = colCards.filter((c) => isDescendantOf(c.id, activeCardId));
        if (branchCards.length > 0) {
          const firstBranchCard = branchCards[0];
          const lastBranchCard = branchCards[branchCards.length - 1];
          const firstPos = colPos.positions[firstBranchCard.id];
          const lastPos = colPos.positions[lastBranchCard.id];
          const groupCenter =
            ((firstPos?.top ?? 0) + (lastPos?.bottom ?? colPos.totalHeight)) / 2;
          const firstCenter = firstPos?.center ?? groupCenter;
          const targetAnchor = Math.min(groupCenter, firstCenter + 100);

          const branchParentId = firstBranchCard.parentId;
          const parentGlobalCenter =
            branchParentId && prevCol.localPositions[branchParentId]
              ? prevCol.rawShift + prevCol.localPositions[branchParentId].center
              : docRootCenter;

          rawShift = parentGlobalCenter - targetAnchor;
        }
      }

      preparedCols.push({
        columnIndex: depth + 1,
        columnTitle: activeParent
          ? `Level ${depth + 1} (${activeParent.title})`
          : `Level ${depth + 1}`,
        parentCard: activeParent,
        cards: colCards,
        localPositions: colPos.positions,
        totalHeight: colPos.totalHeight,
        rawShift,
        colShift: 0,
      });
    }

    if (!focusBranchOnly && activeCardId !== DOC_ROOT_ID) {
      const activeCardChildren = getChildren(activeCardId, cards);
      const activeDepth = depthMap[activeCardId] ?? 0;
      if (activeCardChildren.length > 0 && activeDepth === maxTreeDepth) {
        const prevCol = preparedCols[preparedCols.length - 1];
        const childPos = getLocalPositions(activeCardChildren);
        const parentGlobalCenter = prevCol.localPositions[activeCardId]
          ? prevCol.rawShift + prevCol.localPositions[activeCardId].center
          : prevCol.rawShift + prevCol.totalHeight / 2;
        const firstCenter =
          childPos.positions[activeCardChildren[0].id]?.center ?? childPos.totalHeight / 2;
        const targetAnchor = Math.min(childPos.totalHeight / 2, firstCenter + 100);
        const rawShift = parentGlobalCenter - targetAnchor;

        preparedCols.push({
          columnIndex: maxTreeDepth + 2,
          columnTitle: `Sub of "${cards[activeCardId]?.title || 'Active'}"`,
          parentCard: cards[activeCardId] || null,
          cards: activeCardChildren,
          localPositions: childPos.positions,
          totalHeight: childPos.totalHeight,
          rawShift,
          colShift: 0,
        });
      }
    }

    let minShift = Infinity;
    for (const c of preparedCols) {
      if (c.rawShift < minShift) {
        minShift = c.rawShift;
      }
    }
    if (!Number.isFinite(minShift)) minShift = 0;

    for (const c of preparedCols) {
      c.colShift = Math.max(0, Math.round(c.rawShift - minShift));
    }

    return preparedCols;
  }, [
    documentTitle,
    cards,
    activeCardId,
    activeLineage,
    cardHeights,
    depthMap,
    maxTreeDepth,
    focusBranchOnly,
  ]);
}
