---
title: "Sakuban (策盤) Living Architecture Specification"
mode: "plain"
---

# 1. Spatial Outliner & Tactile Canvas <!-- card:id="arch-core" status="done" role="context" -->
Sakuban (策盤) is a 2D Miller-column Markdown outliner and context-slice compiler (`Full Tree` by default, or `Branch Focus` via `Z`). Flush adjacent columns flow like a continuous Gingko Writer document so active lineages (`Root → Parent → Child`) align horizontally for seamless left-to-right reading.

Bootstrapped via [[#storage-adapter|4. Pluggable Storage & Living Spec Governance]] and [[#living-spec-protocol|4.1 Agent-Aware Living Specification Protocol]].

## 1.1 Statechart Orchestration (XState v5) <!-- card:id="state-orchestration" status="done" role="spec" -->
Models `DocumentState`, `ProjectWorkspaceState`, Undo/Redo history stacks (`past` / `future`), inline draft buffers, and debounced persistence in `src/machines/workspaceMachine.ts` via parallel `interaction` and `documentSync` regions.

Integrates with [[#fuzzy-search|3.2 Fuzzy Wiki-Link Autocomplete]] and `preferencesMachine`.

### 1.1.1 Hierarchical Tree Navigation Actor <!-- card:id="nav-actor" status="done" role="task" -->
Supports keyboard-first traversal (`ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`), `DOC_ROOT_ID` Column 0 focus, **Zen Branch Focus** (`Z` / `TOGGLE_FOCUS_BRANCH_ONLY`), and continuous Gingko-style horizontal lineage alignment (`useCanvasLayout.ts`).

### 1.1.2 Inline Card Editor, Split/Merge & Undo/Redo <!-- card:id="editor-machine" status="done" role="task" -->
Provides isolated `editingDraft` state (`START_EDITING` → `COMMIT_DRAFT` / `CANCEL_DRAFT`), Undo/Redo history (`Mod+Z` / `Mod+Shift+Z`), Split at Cursor (`SPLIT_CARD`, `Alt+Enter` / `Mod+J`), Merge with Previous (`MERGE_WITH_PREVIOUS`), and Cross-Parent Indent/Outdent (`Alt+Right` / `Alt+Left`).

Synchronizes renames via [[#markdown-engine|2.2 Bi-Directional Markdown AST & Link Sync]].

### 1.1.3 Instant Document & Workspace Section Search <!-- card:id="section-search" status="done" role="task" -->
Provides `Mod+K` / `/` quick search (`DocumentSearchModal.tsx`, `searchEngine.ts`) across section numbers, titles, `#card-id` slugs, body text, and `[[#id|Title]]` links, with instant lineage jump (`Enter`) or Slice Studio launch (`Mod+Enter`).

## 1.2 Document Modes & Skeuomorphic Craft <!-- card:id="document-modes" status="done" role="spec" -->
Separates distraction-free specification writing from agentic worktree orchestration through `Plain Outliner` and `Agentic Slice` modes paired with an orthogonal `Seamless Reader` toggle.

### 1.2.1 Plain Outliner & Seamless Reader Toggle <!-- card:id="seamless-reader" status="done" role="task" -->
- **Plain Outliner**: Distraction-free Miller-column authoring with clickable incoming backlinks (`Referenced by: #id`) and structural reparenting controls.
- **Seamless Reader (`isReadOnly`)**: Hides card borders and controls for continuous typographic reading and free canvas panning.

### 1.2.2 Gingko-Inspired Paper Aesthetics & Themes <!-- card:id="skeuomorphic-design" status="done" role="constraint" -->
Warm desk felt (`#F6F2E9`), ivory card stock (`#FFFDF9`), physical paper creases, left spine accents, and six curated themes (`Paper`, `Ocean`, `Dark`, `Solarized Light`, `Solarized Dark`, `System`).

### 1.2.3 Grouped Left Sidebar & 3-Zone Top Header <!-- card:id="workspace-sidebar-nav" status="done" role="task" -->
Groups `WORKSPACE`, `SPECIFICATIONS`, `AUTHORING MODE`, and `FILE & SYNC` into a collapsible left rail (`Mod+B`), paired with a compact 3-zone top header (`Header.tsx`).

### 1.2.4 ShadCN Component Library & Storybook Workbench <!-- card:id="shadcn-storybook-ui" status="done" role="task" -->
Standardizes UI primitives (`Button`, `Badge`, `Card`, `Input`, `Dialog`, `Sheet`, `Tabs`, `Switch`, `Kbd`) in `src/components/ui/*` with CSF3 stories (`ui.stories.tsx`) and an in-app **UI Library / Storybook** workbench.

## 1.3 Miller-Column Project & File Organization <!-- card:id="project-file-workspace" status="done" role="spec" -->
Organizes multi-specification repositories via a top-level **Miller-Column Project Explorer** (`projectWorkspace.ts`, `ProjectMillerExplorer.tsx`) consolidated inside `workspaceMachine.ts` with automatic open-document synchronization.

### 1.3.1 Native File & Folder Pickers (Desktop, Mobile & Web) <!-- card:id="native-file-pickers" status="done" role="task" -->
Provides a cross-platform picker bridge (`nativeFilePicker.ts`) across **Tauri v2 Desktop** (`@tauri-apps/plugin-dialog`), **iOS/Android** (`@capacitor/filesystem`, Web Share API), and **Browser File System Access API**.

# 2. Deterministic Context & Markdown Engine <!-- card:id="context-engine" status="done" role="context" -->
Pure functional compilers in `src/lib/contextCompiler.ts` and `src/lib/markdownEngine.ts` that transform any card in the hierarchy into a bounded, configurable LLM execution prompt or a standard CommonMark `.md` file.

## 2.1 Deterministic Context Slice Compiler <!-- card:id="context-slicer" status="done" role="spec" -->
Given any target `cardId`, `compileCardContextSlice(cardId, cards, options)` extracts the ancestor chain (`Root → ... → Parent`), target card, and configurable `SliceCompileOptions` (`linkDepth` 1-hop or 2-hop `[[#id|Title]]` refs, `+Children`, and `+Siblings`).

### 2.1.1 Exact Token Telemetry & Budget Guardrails <!-- card:id="token-estimator" status="done" role="constraint" -->
Estimates pre-flight prompt budget (`Math.ceil(charCount / 4)`) with configurable **Token Budget Guardrails** (`1k`–`16k` tokens, `isOverBudget`), context reduction ratio, and exact provider `promptTokens` + `completionTokens` (`TokenUsageMetadata`).

### 2.1.2 Single-Slice & Full-Document XML Serialization <!-- card:id="xml-serializer" status="done" role="task" -->
Emits `<context_slice>` XML (`compileSliceToXml` with `CDATA`, `<immediate_children>`, and `<immediate_siblings>`) or structured Markdown (`compileSliceToMarkdown`) for either the **Active Card Slice** or **Full Document** (`compileFullDocumentContextSlice`).

## 2.2 Bi-Directional Markdown AST & Link Sync <!-- card:id="markdown-engine" status="done" role="spec" -->
Provides lossless round-trip conversion (`markdownToTree` ↔ `treeToMarkdown`) using ATX heading levels (`#` = Col 1, `##` = Col 2, `###` = Col 3) and inline `<!-- card:id="..." status="..." role="..." -->` metadata comments.

### 2.2.1 Automatic Cross-Reference Title & Backlink Sync <!-- card:id="link-sync" status="done" role="task" -->
Computes incoming backlinks (`computeBacklinks`) rendered as clickable pills on target cards and automatically rewrites all matching `[[#targetId|Old Title]]` links across the tree via `updateLinkedTitles` whenever a card title is committed.

# 3. Agentic Worktree & Multi-Model Studio <!-- card:id="agentic-scaffold" status="ready" role="context" -->
Binds each Context Slice (`DOC_ROOT_ID` or any `cardId`) to an isolated **Slice Agent Session** (`SliceAgentSession`) with Git worktree branch tracking, file diffs, and 1-click Sakuban spec mutations.

## 3.1 Context-Slice Worktree Studio & SSE Streaming <!-- card:id="slice-worktree-studio" status="done" role="spec" -->
Executes multi-model slice turns via `POST /api/agent/slice-turn-stream` (SSE) and `POST /api/agent/slice-turn` (`server.ts`, `sliceSessionEngine.ts`) across **DeepSeek V4 Flash / Pro**, **Gemini 3.8 Flash / 4 Argon**, **Claude 3.5 Sonnet**, and **GPT-4o** with live token streaming and offline deterministic fallback.

Requires [[#context-slicer|2.1 Deterministic Context Slice Compiler]] and [[#xml-serializer|2.1.2 Single-Slice & Full-Document XML Serialization]].

### 3.1.1 AI Card Decomposition Actor <!-- card:id="card-decomp" status="in-progress" role="task" -->
Breaks complex parent specifications into 2–5 atomic child task cards (`create_child` / `update_card` mutations) via `decomposeMachine.ts` and the Slice Studio `Decompose into Child Cards` preset.

### 3.1.2 Interactive Diff Review & Tree Merge <!-- card:id="diff-review-merge" status="done" role="task" -->
Provides unified file diff approval (`REVIEW_SLICE_DIFF`), 1-click spec mutation application (`APPLY_SLICE_MUTATION`), and worktree merge (`UPDATE_SLICE_STATUS` → `merged`) in `ContextSliceDrawer.tsx`.

## 3.2 Fuzzy Wiki-Link Autocomplete <!-- card:id="fuzzy-search" status="done" role="task" -->
Detects `[[` inside any active card editor (`OPEN_LINK_AUTOCOMPLETE`), fuzzy-filters matching cards by title or `#id`, and inserts formatted `[[#id|Title]]` links on `Enter` or click.

# 4. Pluggable Storage & Living Spec Governance <!-- card:id="storage-adapter" status="done" role="context" -->
Decouples persistence behind `StorageAdapter` (`src/lib/storageAdapter.ts`) with debounced `LocalStorageAdapter` auto-save and native `.md` import/export across desktop, mobile, and web.

## 4.1 Agent-Aware Living Specification Protocol <!-- card:id="living-spec-protocol" status="done" role="constraint" -->
`/SPECIFICATION.md` is imported directly via `?raw` into `src/lib/sampleDocument.ts` as the default tree, and `/AGENTS.md` mandates keeping `/SPECIFICATION.md` synchronized on every architectural or UI change.

## 4.2 Automated Quality Gates & GitHub Actions CI <!-- card:id="ci-governance" status="done" role="spec" -->
Validates every architectural slice and statechart transition via Vitest + React Testing Library (`src/test/features/*.test.ts`), strict TypeScript checking, and production Vite bundling.

### 4.2.1 Continuous Integration Workflow <!-- card:id="ci-pipeline" status="done" role="task" -->
Runs `.github/workflows/ci.yml` (`npm run ci`) on Node 22 across every push and pull request: `npm run lint` (`tsc --noEmit`), `npm test` (Vitest suites), and `npm run build`.
