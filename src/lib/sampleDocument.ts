import { DocumentState, SliceAgentSession } from '../types';
import { markdownToTree } from './markdownEngine';
import rawLivingSpecMarkdown from '../../SPECIFICATION.md?raw';

/**
 * Canonical Living Specification Markdown loaded directly from `/SPECIFICATION.md`.
 * Updating `/SPECIFICATION.md` automatically updates the default sample document tree.
 */
export const SAMPLE_MARKDOWN: string = rawLivingSpecMarkdown;

function createSeededSliceSessions(): Record<string, SliceAgentSession> {
  return {

      'nav-actor': {
        sliceCardId: 'nav-actor',
        scope: 'active',
        worktreeBranch: 'delta/slice-nav-actor',
        status: 'in_review',
        connectedAgent: 'Gemini 3.8 Flash • Sakuban Slice Runner',
        updatedAt: '12 mins ago',
        messages: [
          {
            id: 'msg-nav-1',
            sender: 'user',
            authorName: 'Architect',
            timestamp: '18 mins ago',
            sliceSnapshotTokens: 348,
            content:
              'Implement the spatial Arrow key navigation and active lineage tracker for this context slice (`arch-core` → `state-orchestration` → `nav-actor`). Make sure sibling boundaries and DOC_ROOT_ID transitions are deterministic.',
          },
          {
            id: 'msg-nav-2',
            sender: 'agent',
            authorName: 'Sakuban Slice Agent (Gemini 3.8 Flash)',
            timestamp: '12 mins ago',
            sliceSnapshotTokens: 612,
            tokenUsage: {
              promptTokens: 348,
              completionTokens: 264,
              thoughtsTokens: 0,
              totalTokens: 612,
              model: 'gemini-3.8-flash',
              isActual: true,
            },
            content:
              'I implemented the spatial navigation actor transitions grounded in the `arch-core` → `state-orchestration` → `nav-actor` context slice.\n\n- Added `NAV_UP`, `NAV_DOWN`, `NAV_LEFT`, and `NAV_RIGHT` guards in `workspaceMachine.ts`.\n- Bound keyboard listeners in `useCanvasKeyboard.ts` so arrow navigation respects inline editing boundaries.\n- Prepared 1 follow-up sub-card for viewport auto-centering invariants.',
            commit: {
              sha: '8f4c21a',
              message: 'feat(nav-actor): deterministic Miller-column arrow key navigation & lineage',
              author: 'Sakuban Slice Agent',
              timestamp: '12 mins ago',
              branch: 'delta/slice-nav-actor',
              stats: {
                filesChanged: 2,
                insertions: 64,
                deletions: 11,
              },
            },
            fileDiffs: [
              {
                id: 'diff-nav-1',
                path: 'src/machines/workspaceMachine.ts',
                status: 'modified',
                insertions: 42,
                deletions: 8,
                summary: 'Added deterministic NAV_LEFT / NAV_RIGHT column traversal and DOC_ROOT_ID boundary handling',
                reviewState: 'approved',
                unifiedDiff: `@@ -217,12 +217,28 @@ export const workspaceMachine = setup({\n             NAV_LEFT: {\n               actions: assign({\n                 activeCardId: ({ context }) => {\n-                  const curr = context.doc.cards[context.activeCardId];\n-                  return curr?.parentId ?? context.activeCardId;\n+                  if (context.activeCardId === DOC_ROOT_ID) {\n+                    return DOC_ROOT_ID;\n+                  }\n+                  const curr = context.doc.cards[context.activeCardId];\n+                  if (curr && curr.parentId && context.doc.cards[curr.parentId]) {\n+                    return curr.parentId;\n+                  }\n+                  if (curr && curr.parentId === null) {\n+                    return DOC_ROOT_ID;\n+                  }\n+                  return context.activeCardId;\n                 },\n               }),\n             },`,
              },
              {
                id: 'diff-nav-2',
                path: 'src/features/outliner/canvas/useCanvasKeyboard.ts',
                status: 'modified',
                insertions: 22,
                deletions: 3,
                summary: 'Bound Arrow keys and Cmd+Arrow shortcuts to active slice navigation',
                reviewState: 'pending',
                unifiedDiff: `@@ -28,6 +28,19 @@ export function useCanvasKeyboard({\n+      if (e.key === 'ArrowUp') {\n+        e.preventDefault();\n+        onNavUp();\n+      } else if (e.key === 'ArrowDown') {\n+        e.preventDefault();\n+        onNavDown();\n+      } else if (e.key === 'ArrowLeft') {\n+        e.preventDefault();\n+        onNavLeft();\n+      } else if (e.key === 'ArrowRight') {\n+        e.preventDefault();\n+        onNavRight();\n+      }`,
              },
            ],
            specMutations: [
              {
                id: 'mut-nav-1',
                type: 'create_child',
                targetCardId: 'nav-actor',
                title: '1.1.1.1 Viewport Auto-Centering Physics',
                body: 'Smoothly scrolls the 2D Miller canvas so the active card remains centered within 20px tolerance unless space-panning is active.',
                role: 'task',
                status: 'ready',
                rationale: 'Captures the smooth scroll-centering behavior introduced alongside keyboard navigation.',
                applied: false,
              },
            ],
          },
        ],
      },
      'context-slicer': {
        sliceCardId: 'context-slicer',
        scope: 'active',
        worktreeBranch: 'delta/slice-context-slicer',
        status: 'merged',
        connectedAgent: 'Gemini 3.8 Flash • Sakuban Slice Runner',
        updatedAt: '1 hour ago',
        messages: [
          {
            id: 'msg-slicer-1',
            sender: 'user',
            authorName: 'Architect',
            timestamp: '1 hour ago',
            sliceSnapshotTokens: 310,
            content:
              'Compile the deterministic ancestor lineage and explicit `[[#id|Title]]` reference resolver in `contextCompiler.ts`, excluding sibling noise.',
          },
          {
            id: 'msg-slicer-2',
            sender: 'agent',
            authorName: 'Sakuban Slice Agent (Gemini 3.8 Flash)',
            timestamp: '1 hour ago',
            sliceSnapshotTokens: 528,
            tokenUsage: {
              promptTokens: 310,
              completionTokens: 218,
              thoughtsTokens: 0,
              totalTokens: 528,
              model: 'gemini-3.8-flash',
              isActual: true,
            },
            content:
              'Implemented `compileCardContextSlice` and `compileFullDocumentContextSlice` with strict sibling exclusion and deduplicated `[[#card-id]]` reference resolution. All 7 unit tests in `contextCompiler.test.ts` pass and the worktree has been merged.',
            commit: {
              sha: '3e91b04',
              message: 'feat(context-slicer): deterministic ancestor lineage + CDATA XML compiler',
              author: 'Sakuban Slice Agent',
              timestamp: '1 hour ago',
              branch: 'delta/slice-context-slicer',
              stats: {
                filesChanged: 2,
                insertions: 168,
                deletions: 0,
              },
            },
            fileDiffs: [
              {
                id: 'diff-slicer-1',
                path: 'src/lib/contextCompiler.ts',
                status: 'added',
                insertions: 168,
                deletions: 0,
                summary: 'Deterministic ancestor traversal, link extraction, and XML/Markdown serializers',
                reviewState: 'approved',
                unifiedDiff: `@@ -1,0 +1,29 @@\n+export function compileCardContextSlice(\n+  cardId: string,\n+  cards: Record<string, CardNode>\n+): ContextSliceResult | null {\n+  const targetCard = cards[cardId];\n+  if (!targetCard) return null;\n+\n+  // 1. Traverse up the tree to build ancestor chain: [Root, ..., Parent]\n+  const ancestorChain: CardNode[] = [];\n+  let currParentId = targetCard.parentId;\n+  const visited = new Set<string>();\n+  while (currParentId && cards[currParentId] && !visited.has(currParentId)) {\n+    visited.add(currParentId);\n+    ancestorChain.push(cards[currParentId]);\n+    currParentId = cards[currParentId].parentId;\n+  }\n+  ancestorChain.reverse();\n+  return { cardId, targetCard, ancestorChain };\n+}`,
              },
            ],
          },
        ],
      },
      'card-decomp': {
        sliceCardId: 'card-decomp',
        scope: 'active',
        worktreeBranch: 'delta/slice-card-decomp',
        status: 'in_review',
        connectedAgent: 'Gemini 3.8 Flash • Sakuban Slice Runner',
        updatedAt: '25 mins ago',
        messages: [
          {
            id: 'msg-decomp-1',
            sender: 'user',
            authorName: 'Architect',
            timestamp: '28 mins ago',
            sliceSnapshotTokens: 274,
            content:
              'Overhaul Agentic Architecture so agent threads, git commits, and code diffs attach per Context Slice rather than cluttering individual cards.',
          },
          {
            id: 'msg-decomp-2',
            sender: 'agent',
            authorName: 'Sakuban Slice Agent (Gemini 3.8 Flash)',
            timestamp: '25 mins ago',
            sliceSnapshotTokens: 519,
            tokenUsage: {
              promptTokens: 274,
              completionTokens: 245,
              thoughtsTokens: 0,
              totalTokens: 519,
              model: 'gemini-3.8-flash',
              isActual: true,
            },
            content:
              'Transitioned Agentic Architecture from per-card metadata dropdowns to **Context-Slice Worktree Sessions** (`SliceAgentSession`). Each slice now binds directly to a live agent conversation, git commits, reviewable file diffs, and bi-directional Sakuban spec mutations.',
            commit: {
              sha: 'c42d79e',
              message: 'refactor(agentic): bind agent threads, git commits, and diffs to context slices',
              author: 'Sakuban Slice Agent',
              timestamp: '25 mins ago',
              branch: 'delta/slice-card-decomp',
              stats: {
                filesChanged: 3,
                insertions: 194,
                deletions: 78,
              },
            },
            fileDiffs: [
              {
                id: 'diff-decomp-1',
                path: 'src/lib/sliceSessionEngine.ts',
                status: 'added',
                insertions: 194,
                deletions: 0,
                summary: 'Context-slice session engine with worktree branch tracking and spec mutation sync',
                reviewState: 'pending',
                unifiedDiff: `@@ -1,0 +1,22 @@\n+export interface SliceSessionSummary {\n+  sliceCardId: string;\n+  worktreeBranch: string;\n+  status: SliceSessionStatus;\n+  commitCount: number;\n+  filesChangedCount: number;\n+  insertions: number;\n+  deletions: number;\n+}`,
              },
            ],
            specMutations: [
              {
                id: 'mut-decomp-1',
                type: 'update_card',
                targetCardId: 'card-decomp',
                title: '3.1 Slice-Bound Agent & Worktree Protocol',
                body: 'Binds each compiled Context Slice (Root -> Ancestors -> Target + [[#links]]) to an isolated Git worktree branch, multi-turn agent conversation, unified code diffs, and 1-click Sakuban spec mutations.',
                role: 'spec',
                status: 'done',
                rationale: 'Updates section 3.1 to reflect the new Context-Slice-centric Agentic Architecture.',
                applied: false,
              },
            ],
          },
        ],
      },
      'living-spec-protocol': {
        sliceCardId: 'living-spec-protocol',
        scope: 'active',
        worktreeBranch: 'delta/slice-living-spec',
        status: 'merged',
        connectedAgent: 'Gemini 3.8 Flash • Sakuban Slice Runner',
        updatedAt: 'Just now',
        messages: [
          {
            id: 'msg-livingspec-1',
            sender: 'user',
            authorName: 'Architect',
            timestamp: '2 mins ago',
            sliceSnapshotTokens: 326,
            content:
              'Codify Sakuban in a root `/SPECIFICATION.md` file loaded directly as the default sample data, and document the Living Specification protocol in `/AGENTS.md` so every future prompt updates the spec.',
          },
          {
            id: 'msg-livingspec-2',
            sender: 'agent',
            authorName: 'Sakuban Slice Agent (Gemini 3.8 Flash)',
            timestamp: 'Just now',
            sliceSnapshotTokens: 564,
            tokenUsage: {
              promptTokens: 326,
              completionTokens: 238,
              thoughtsTokens: 0,
              totalTokens: 564,
              model: 'gemini-3.8-flash',
              isActual: true,
            },
            content:
              'Codified the full project architecture in `/SPECIFICATION.md`, wired `src/lib/sampleDocument.ts` to parse `/SPECIFICATION.md?raw` via `markdownToTree()`, and established `/AGENTS.md` to enforce living-spec synchronization on every prompt.',
            commit: {
              sha: 'a91f3e2',
              message: 'feat(spec): load /SPECIFICATION.md as living default sample & add AGENTS.md governance',
              author: 'Sakuban Slice Agent',
              timestamp: 'Just now',
              branch: 'delta/slice-living-spec',
              stats: {
                filesChanged: 4,
                insertions: 246,
                deletions: 185,
              },
            },
            fileDiffs: [
              {
                id: 'diff-livingspec-1',
                path: 'src/lib/sampleDocument.ts',
                status: 'modified',
                insertions: 24,
                deletions: 185,
                summary: 'Load /SPECIFICATION.md?raw directly via markdownToTree(SAMPLE_MARKDOWN)',
                reviewState: 'approved',
                unifiedDiff: `@@ -1,5 +1,12 @@\n+import { DocumentState, SliceAgentSession } from '../types';\n+import { markdownToTree } from './markdownEngine';\n+import rawLivingSpecMarkdown from '../../SPECIFICATION.md?raw';\n+\n+export const SAMPLE_MARKDOWN: string = rawLivingSpecMarkdown;\n+\n+export function getSampleDocument(): DocumentState {\n+  const parsed = markdownToTree(SAMPLE_MARKDOWN);\n+  return { ...parsed, sliceSessions: createSeededSliceSessions() };\n+}`,
              },
            ],
          },
        ],
      },
  };
}

export function getSampleDocument(): DocumentState {
  const parsed = markdownToTree(SAMPLE_MARKDOWN);
  return {
    ...parsed,
    sliceSessions: createSeededSliceSessions(),
  };
}


