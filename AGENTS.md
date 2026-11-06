# AGENTS.md — AI Coding Agent & Living Specification Guide

This file defines mandatory architectural invariants and the **Living Specification Protocol** for all AI coding agents, assistants, and contributors working on **Sakuban (策盤)**.

---

## 1. Mandatory Rule: Keep `/SPECIFICATION.md` Synchronized

**`/SPECIFICATION.md` is a Living Specification that is directly compiled into the application's default sample data.**

- `src/lib/sampleDocument.ts` imports `/SPECIFICATION.md?raw` and parses it at runtime via `markdownToTree(SAMPLE_MARKDOWN)` (`src/lib/markdownEngine.ts`).
- Whenever a user opens Sakuban for the first time—or clicks **Reset to Sample**—the cards rendered on the 2D Miller-column canvas are the exact headings and paragraphs from `/SPECIFICATION.md`.

### Agent Action Requirement (Every Prompt / Turn)
Whenever a prompt or task modifies, adds, or removes any of the following:
1. **UI / UX Workflows & Modes** (e.g., Plain Outliner, Agentic Architecture, Read-Only Seamless Reader, themes, keyboard shortcuts, modals)
2. **State Machines (`XState v5`)** (`workspaceMachine.ts`, `preferencesMachine.ts`, `decomposeMachine.ts`, outliner actors)
3. **Context Slice Compiler or Markdown AST Engine** (`contextCompiler.ts`, `markdownEngine.ts`, `sliceSessionEngine.ts`)
4. **Backend API Routes or Persistence** (`server.ts`, `storageAdapter.ts`)
5. **Build, Test, or CI Configuration** (`vite.config.ts`, `.github/workflows/ci.yml`, `package.json`)

**You MUST update `/SPECIFICATION.md` in the same turn** so the specification accurately reflects the current state of the project.

---

## 2. `/SPECIFICATION.md` Formatting & Structural Invariants

Because `/SPECIFICATION.md` is parsed directly by `markdownToTree()`, always follow these syntax rules when editing it:

1. **YAML Frontmatter**:
   Keep the top frontmatter block intact:
   ```markdown
   ---
   title: "Sakuban (策盤) Living Architecture Specification"
   mode: "plain"
   ---
   ```
2. **ATX Heading Hierarchy (`#` through `######`)**:
   - `#` = Column 1 (Top-level architectural domains)
   - `##` = Column 2 (Subsystem specifications)
   - `###` = Column 3 (Concrete tasks, actors, and protocols)
   - `####` = Column 4 (Granular sub-tasks or constraints)
3. **Inline Card Metadata Comment**:
   Every heading MUST end with an HTML metadata comment specifying a stable `id`, `status`, and `role`:
   ```markdown
   ## 2.1 Deterministic Context Slice Compiler <!-- card:id="context-slicer" status="done" role="spec" -->
   ```
   - Allowed `status`: `draft` | `ready` | `in-progress` | `done` | `blocked`
   - Allowed `role`: `context` | `spec` | `task` | `constraint`
4. **Bi-Directional Cross-References (`[[#id|Title]]`)**:
   Use `[[#card-id|Display Title]]` inside card bodies to link related architectural cards. The Deterministic Context Slicer (`compileCardContextSlice`) automatically resolves these links into `<linked_references>` when compiling an agent slice.
5. **Preserved Core Card IDs for Seeded Worktree Sessions & Tests**:
   The following card IDs in `/SPECIFICATION.md` are bound to seeded `sliceSessions` in `src/lib/sampleDocument.ts` and verified by `src/test/features/sliceSessionEngine.test.ts`. Do not delete or rename these IDs without updating `sampleDocument.ts` and the test suite:
   - `arch-core` (Root domain for Spatial Outliner)
   - `nav-actor` (Bound to `delta/slice-nav-actor` session)
   - `context-slicer` (Bound to `delta/slice-context-slicer` session)
   - `card-decomp` (Bound to `delta/slice-card-decomp` session)
   - `living-spec-protocol` (Bound to `delta/slice-living-spec` session)

---

## 3. Repository Architecture Map

| Path | Responsibility |
| :--- | :--- |
| `/SPECIFICATION.md` | **Canonical Living Specification** of Sakuban; imported via `?raw` into `src/lib/sampleDocument.ts` as the default document tree. |
| `/AGENTS.md` | Agent-aware governance instructions ensuring `/SPECIFICATION.md` is updated on every prompt. |
| `/src/lib/sampleDocument.ts` | Loads `/SPECIFICATION.md?raw` via `markdownToTree()` and attaches seeded `SliceAgentSession` worktree histories. |
| `/src/lib/projectWorkspace.ts` | Multi-folder, multi-document `ProjectWorkspaceState` tree manager, Miller-column folder lineage, and seeded project specifications. |
| `/src/lib/nativeFilePicker.ts` | Cross-platform Native File & Directory Picker bridge (Tauri v2 Desktop, iOS/Android Capacitor/SAF/Web Share, File System Access API, and web fallback). |
| `/src/lib/markdownEngine.ts` | Lossless bi-directional ATX Markdown $\leftrightarrow$ `CardNode` tree parser/serializer and `[[#id\|Title]]` link synchronizer. |
| `/src/lib/contextCompiler.ts` | Deterministic single-slice (`compileCardContextSlice`) and full-document (`compileFullDocumentContextSlice`) XML/Markdown compiler. |
| `/src/lib/sliceSessionEngine.ts` | Context-Slice worktree session manager, `/api/agent/slice-turn` client, and offline deterministic fallback generator. |
| `/src/lib/storageAdapter.ts` | `LocalStorageAdapter` persistence for both `ProjectWorkspaceState` and `DocumentState` with automatic living-spec migration. |
| `/src/machines/workspaceMachine.ts` | Root XState v5 parallel statechart (`interaction` + `documentSync`). |
| `/src/features/` | Modular feature slices (`files/`, `outliner/`, `navigation/`, `inspector/`, `agentic/`, `markdown-sync/`, `theme/`). |
| `/server.ts` | Express + Vite middleware server hosting `POST /api/agent/slice-turn` (`@google/genai`). |
| `/src/test/features/` | 9 Vitest feature and statechart test suites. |

---

## 4. Verification Workflow

After modifying code and updating `/SPECIFICATION.md`, always verify:

```bash
npm run lint    # TypeScript strict check (tsc --noEmit)
npm test        # Vitest unit & statechart suite
npm run build   # Production Vite bundle check
```
Or run the unified CI script:
```bash
npm run ci
```
