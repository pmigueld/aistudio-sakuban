# Sakuban (策盤) Technical Architecture

This document describes the core architectural decisions, statecharts, data structures, and compilation pipelines powering **Sakuban**.

---

## 1. Architectural Principles

1. **Deterministic Context Slicing Over Ad-Hoc Prompting**: Every card in the hierarchy represents an isolated specification slice whose context is strictly a pure function of its ancestor chain (`Root -> ... -> Parent`), its resolved `[[#card-id|Title]]` cross-references, and the target card itself.
2. **Explicit Statecharts Over Implicit UI Booleans**: All user interactions, draft lifecycles, link autocomplete, debounced persistence, and user preferences are modeled using **XState v5** state machines.
3. **Bi-Directional Specification & Worktree Sync**: Specifications and agent implementations are never one-way. Coding agents operate on a Context Slice worktree session and emit structured **Sakuban Spec Mutations** (`create_child` / `update_card`) that update the document tree in place.
4. **Lossless Plain-Text Portability**: At any moment, the entire 2D card tree serializes losslessly to a single human-readable Markdown file with standard ATX headings (`#`–`######`) and inline HTML comment metadata.

---

## 2. Statechart Architecture (`XState v5`)

### 2.1 Root Workspace Machine (`src/machines/workspaceMachine.ts`)

`workspaceMachine` is a parallel statechart with two orthogonal regions:

```text
workspaceMachine (parallel)
├── interaction
│   ├── navigating          (Default keyboard & pointer navigation across columns)
│   ├── editingCard
│   │   ├── typing          (Live draft buffer for card title, body, status, and role)
│   │   └── linkAutocomplete (Active when typing `[[` to search and insert `[[#id|Title]]`)
│   └── inspectingSlice     (Context Slice Worktree Studio & Inspector modal active)
└── documentSync
    ├── clean               (In-memory document matches persisted storage)
    ├── dirty               (300ms debounce timer resets on any document mutation event)
    └── saving              (Invokes StorageAdapter.saveDocument and transitions to clean)
```

#### Key Guarantees
- **Draft Isolation**: Edits inside `editingCard` mutate an isolated `editingDraft` buffer. Pressing `Escape` (`CANCEL_DRAFT`) cleanly restores the card or prunes an empty newly created card without polluting storage.
- **Referential Integrity on Rename**: On `COMMIT_DRAFT`, if a card's title changed, `updateLinkedTitles()` automatically rewrites every `[[#card-id|Old Title]]` across all cards in `O(N)` time so link labels never go stale.
- **Cascading Subtree Deletion**: `DELETE_CARD` computes the transitive closure of descendant cards, removes them atomically, and deterministically selects the nearest remaining sibling or parent card.

### 2.2 Feature State Machines
- **`preferencesMachine` (`src/features/theme/preferencesMachine.ts`)**: Manages visual theme (`paper`, `ocean`, `dark`, `solarized-dark`, `solarized-light`, `system`), active highlight style, read-only reader mode (`isReadOnly`), and column width preferences with automatic `localStorage` persistence.
- **`decomposeMachine` (`src/features/agentic/decomposeMachine.ts`)**: Orchestrates AI-assisted or deterministic decomposition of a parent specification card into reviewable child cards prior to committing `DECOMPOSE_APPLY`.
- **Outliner Actors (`src/features/outliner/`)**: Modular actors for canvas scroll/pan alignment (`canvasActor`), column ordering (`columnActor`), and card interaction (`cardActor`).

---

## 3. Deterministic Context Slice Compiler (`src/lib/contextCompiler.ts`)

### 3.1 Single-Slice Compilation (`compileCardContextSlice`)

Given a target `cardId` and the `Record<string, CardNode>` map:

1. **Ancestor Lineage Traversal**:
   Walks `parentId` pointers from `targetCard` up to the `Level 1` root card with cycle detection (`visited` set), then reverses the list to produce `[Root, ..., ImmediateParent]`. Sibling cards at any level are intentionally excluded.
2. **Explicit Cross-Reference Resolution**:
   Extracts all `[[#id|Title]]` references from `targetCard.body` and every card in `ancestorChain`. De-duplicates IDs, removes any ID already present in `ancestorChain` or `targetCard`, and sorts resolved `CardNode` objects deterministically by `id`.
3. **Dual-Format Emission**:
   - **Agent XML (`xmlSlice`)**: Emits a structured `<execution_slice>` document with `<project_context>`, `<linked_references>`, and `<target_card>` wrapped in `<![CDATA[...]]>` blocks.
   - **Markdown (`markdownSlice`)**: Emits a clean hierarchical Markdown briefing for human review or Markdown-native tools.
4. **Token Estimation**:
   Computes character count and token budget (`Math.ceil(charCount / 4)`) both for individual slices and cumulative branches (`calculateBranchTokens`).

### 3.2 Full-Document Compilation (`compileFullDocumentContextSlice`)

When the Virtual Document Root (`__doc_root__`) or `All Cards` scope is selected, the compiler performs a depth-first pre-order traversal (`1 -> 1.1 -> 1.2 -> 2`), resolves all cross-references across the document, and emits `<execution_slice scope="full_document">`.

---

## 4. Context Slice Worktree Studio & Server API

### 4.1 Data Model (`src/types/index.ts`)

Each Context Slice is associated with a `SliceAgentSession` keyed by `sliceCardId` in `DocumentState.sliceSessions`:

- **`worktreeBranch`**: Deterministic Git worktree branch name (e.g., `slice/auth-jwt`).
- **`status`**: `'idle' | 'running' | 'in_review' | 'merged' | 'blocked'`. Updating the session status automatically synchronizes the corresponding `CardNode.status` badge in the outliner.
- **`messages`**: Chronological `SliceAgentMessage[]` entries containing:
  - `content`: Architectural analysis and implementation summary in Markdown.
  - `commit`: `DeltaCommit` (`sha`, `message`, `author`, `branch`, `stats`).
  - `fileDiffs`: `DeltaFileDiff[]` with unified diffs (`@@ -a,b +c,d @@`) and interactive review states (`pending`, `approved`, `changes_requested`).
  - `specMutations`: `SakubanSpecMutation[]` (`create_child` or `update_card`) with 1-click application into the Sakuban card tree via `APPLY_SLICE_MUTATION`.

### 4.2 Server-Side Gemini Endpoint (`server.ts`)

- **`POST /api/agent/slice-turn`**:
  Accepts the compiled `<execution_slice>` XML, worktree branch, conversation history, and architect prompt.
- Uses `@google/genai` with a strict `responseSchema` (`replyMarkdown`, `recommendedStatus`, `commit`, `fileDiffs`, `specMutations`).
- If `GEMINI_API_KEY` is not configured in `.env`, the client (`executeSliceAgentTurn` in `src/lib/sliceSessionEngine.ts`) transparently falls back to a deterministic local generator that synthesizes context-aware commits, diffs, and spec mutations from the slice AST.

---

## 5. Bi-Directional Markdown Engine (`src/lib/markdownEngine.ts`)

Sakuban's `.md` format is 100% valid CommonMark/GFM:

```markdown
---
title: "Sakuban Architecture Specification"
mode: "agentic"
---

# Core Outliner Engine <!-- card:id="arch-core" status="ready" role="spec" -->
Card body markdown with cross-links like [[#state-xstate|XState v5 Architecture]].

## XState v5 Architecture <!-- card:id="state-xstate" status="in-progress" role="task" -->
Child card specification body...
```

- **`markdownToTree(rawMarkdown)`**: Parses YAML frontmatter, splits ATX headings (`#` to `######`), extracts `<!-- card:id="..." status="..." role="..." -->` attributes (or generates deterministic slugs for plain Markdown files), reconstructs parent-child pointers using a 6-level ancestor stack, and indexes `[[#id|Title]]` links.
- **`treeToMarkdown(doc)`**: Performs a depth-first ordered walk of `doc.cards` to emit clean Markdown that round-trips back into `markdownToTree` without data loss.
