# Sakuban (策盤) — Core Outliner & Context Slicer

[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6.svg)](./tsconfig.json)
[![Statecharts: XState v5](https://img.shields.io/badge/Statecharts-XState%20v5-black.svg)](./src/machines/workspaceMachine.ts)
[![Tests: Vitest](https://img.shields.io/badge/Tests-Vitest-6E9F18.svg)](./src/test)

**Sakuban (策盤 — "Strategy Board")** is a horizontal 2D Miller-column Markdown outliner, deterministic context-slice compiler, and agentic worktree studio designed for software specifications, RFCs, and autonomous engineering workflows.

Taking tactile spatial inspiration from **[Gingko Writer](https://gingkowriter.com/)** and context-slice worktree inspiration from **[Delta](https://delta.dev/)**, Sakuban treats every node in your specification tree not just as a paragraph of prose, but as a **deterministic Context Slice** bound to its own isolated agent conversation, Git worktree branch, unified code diffs, and bi-directional specification mutations.

---

## Why Sakuban?

Traditional linear Markdown documents fail when specifications grow complex or when delegating implementation work to coding agents:
1. **Linear Context Pollution**: Sending an entire 8,000-word specification to an agent introduces sibling noise and unrelated sub-systems; sending only a single paragraph strips away top-level architectural constraints.
2. **Copy-Paste Friction**: Manually assembling prompt context, copying it into external chat windows, and manually back-porting architectural discoveries into the spec causes rapid drift between specification and codebase.

Sakuban solves both problems with **Deterministic Context Slicing** and **Per-Slice Worktree Sessions**:

```text
Context Slice(Card X) = Ancestor Lineage (Root -> ... -> Parent)
                      + Explicit Cross-References ([[#card-id|Title]])
                      + Target Card (Card X)
```

Every Context Slice compiles deterministically—excluding sibling noise—and connects directly to an integrated **Context Slice Worktree Studio** where coding agents execute against that exact slice, produce unified code diffs and Git commits, and propose **1-click Spec Mutations** back into the Sakuban card tree.

---

## Key Features

### 1. Spatial 2D Miller-Column Outliner
- **Full-Tree Spatial Visibility**: View the entire specification tree across horizontal columns (`Level 1` through `Level N`) with dynamic row synchronization that keeps parent cards aligned with their active children.
- **Tactile Skeuomorphic Design**: Warm paper textures, recesseddesk wells, physical card elevation, and multi-theme support (`Paper`, `Ocean`, `Dark`, `Solarized Light`, `Solarized Dark`, `System`).
- **Seamless Read-Only Mode**: Toggle a distraction-free continuous reader mode (`Read-Only`) where card chrome fades away, selection locks are disabled, and the canvas transforms into a clean, selectable specification document.
- **Bi-Directional Wiki-Links**: Reference any card across the tree using `[[#card-id|Card Title]]` with live `[[` autocomplete. Renaming a card's title automatically updates all referencing links across the document.

### 2. Two Purpose-Built Document Modes
- **Plain Outliner Mode (Default)**: Focused on authoring clean, context-sliceable Markdown specifications without agentic scaffolding clutter.
- **Agentic Architecture Mode**: Elevates **Context Slices** into first-class execution units with live slice token budgets (`~tok`), semantic roles (`spec`, `task`, `context`, `constraint`), worktree branch pills (`slice/<card-id>`), commit/diff counters, and direct 1-click entry into the **Context Slice Worktree Studio**.

### 3. Context Slice Worktree Studio
- **Direct Agent Connection (Zero Copy-Paste Required)**: Each Context Slice maintains its own persistent agent session (`SliceAgentSession`) bound to a dedicated Git worktree branch (`slice/<card-id>` or `slice/full-document`).
- **Action Presets & Interactive Prompts**: Dispatch `Implement Slice`, `Review & Audit`, `Decompose Sub-Specs`, or custom architectural instructions directly against the compiled XML slice.
- **Unified Code Diffs & Review Workflow**: Inspect realistic per-file unified diffs (`@@ -a,b +c,d @@`) with syntax-colored additions/deletions and mark each file diff as `Approved` or `Request Changes`.
- **Bi-Directional Sakuban Spec Mutations**: Agents propose concrete updates (`create_child` or `update_card`) back to the Sakuban tree so newly discovered edge cases and implementation notes stay synchronized with the specification with a single click.
- **Raw Slice Payloads On Demand**: Inspect or copy the compiled **Agent XML** (`<execution_slice>`), **Slice Markdown**, or **Full Document Markdown** whenever needed for external CLI or MCP pipelines.

### 4. Lossless Bi-Directional Markdown Engine
- Import and export standard `.md` files with YAML frontmatter (`title`, `mode`) and ATX headings (`#` through `######`).
- Card metadata (`id`, `status`, `role`) is preserved round-trip via unobtrusive HTML comments (`<!-- card:id="auth-jwt" status="ready" role="spec" -->`).

---

## Quick Start

### Prerequisites
- **Node.js** `>= 20.0.0` (or **Bun** `>= 1.1`)
- **npm** (or `bun`)

### 1. Clone & Install
```bash
git clone https://github.com/your-org/sakuban.git
cd sakuban
npm install
```

### 2. Configure Environment (Optional)
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
- **With `GEMINI_API_KEY`**: The Express server (`/api/agent/slice-turn` in `server.ts`) uses `@google/genai` with structured JSON schema output to generate live context-slice implementations, unified diffs, Git commits, and spec mutations.
- **Without `GEMINI_API_KEY`**: Sakuban works out of the box offline and automatically falls back to its deterministic local slice execution engine (`src/lib/sliceSessionEngine.ts`).

### 3. Start the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Keyboard Shortcuts

Sakuban is designed for keyboard-first navigation and editing:

| Shortcut | Mode | Action |
| :--- | :--- | :--- |
| `↑` / `↓` | Navigating | Move focus between sibling cards in the current column |
| `←` / `→` | Navigating | Move focus to parent column (`←`) or first child column (`→`) |
| `Enter` | Navigating | Enter edit mode on the active card |
| `Cmd/Ctrl + Enter` | Editing | Commit draft changes and return to navigation mode |
| `Escape` | Editing / Modal | Cancel card draft (or dismiss active autocomplete / modal) |
| `Cmd/Ctrl + ↓` (or `J`) | Navigating | Create a new sibling card below the active card |
| `Cmd/Ctrl + →` (or `L`) | Navigating | Create a new child card in the next column |
| `Alt + ↑` / `Alt + ↓` | Navigating | Reorder the active card up or down among its siblings |
| `Cmd/Ctrl + Backspace` | Navigating | Delete the active card and its descendants |
| `[[` | Editing | Trigger live cross-card link (`[[#card-id\|Title]]`) autocomplete |

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the full-stack Express + Vite middleware server on `http://localhost:3000` |
| `npm test` | Runs the Vitest unit and state-machine test suite (`56` tests across `9` suites) |
| `npm run test:watch` | Runs Vitest in interactive watch mode |
| `npm run lint` | Runs strict TypeScript typechecking (`tsc --noEmit`) |
| `npm run build` | Builds the production SPA bundle into `dist/` |
| `npm start` | Runs `server.ts` in production mode |

---

## Project Structure

```text
sakuban/
├── SPECIFICATION.md                  # Canonical Living Specification loaded directly as default sample data
├── AGENTS.md                         # Agent-aware governance & Living Specification synchronization rules
├── server.ts                         # Full-stack Express + Vite server & /api/agent/slice-turn endpoint
├── index.html                        # HTML entry point & typography imports
├── src/
│   ├── App.tsx                       # Root application shell, keyboard controller & modal orchestration
│   ├── types/
│   │   └── index.ts                  # Core domain types (CardNode, ContextSliceResult, SliceAgentSession)
│   ├── machines/
│   │   └── workspaceMachine.ts       # Root XState v5 parallel statechart (interaction + documentSync)
│   ├── lib/
│   │   ├── contextCompiler.ts        # Deterministic Context Slice compiler (XML & Markdown)
│   │   ├── markdownEngine.ts         # Bi-directional Markdown <-> CardNode AST parser & serializer
│   │   ├── sliceSessionEngine.ts     # Per-slice worktree session manager, API client & deterministic fallback
│   │   ├── storageAdapter.ts         # Pluggable storage adapter (Browser localStorage / Tauri ready)
│   │   └── sampleDocument.ts         # Parses /SPECIFICATION.md?raw & attaches seeded slice sessions
│   ├── features/
│   │   ├── outliner/                 # Canvas layout, Column, and Card XState actors & UI components
│   │   ├── navigation/               # Hierarchy numbering & active lineage helpers
│   │   ├── inspector/                # Context slice inspector state & formatting utilities
│   │   ├── agentic/                  # Sub-card decomposition state machine & UI
│   │   ├── markdown-sync/            # Markdown import/export modal flows
│   │   └── theme/                    # User preferences & theme state machine
│   ├── components/                   # Shared UI components (Header, MillerCanvas, ContextSliceDrawer, etc.)
│   └── test/                         # Comprehensive Vitest test suites for all state machines & compilers
└── docs/
    └── ARCHITECTURE.md               # Deep-dive technical & statechart architecture guide
```

---

## Documentation & Community

- **[Living Specification (`SPECIFICATION.md`)](./SPECIFICATION.md)** — Canonical Sakuban specification written in bi-directional ATX Markdown and loaded directly as the app's default sample document.
- **[Agent Governance (`AGENTS.md`)](./AGENTS.md)** — Instructions for coding agents ensuring `/SPECIFICATION.md` stays synchronized with every code change.
- **[Architecture Guide (`docs/ARCHITECTURE.md`)](./docs/ARCHITECTURE.md)** — Deep dive into the XState v5 statecharts, deterministic context-slice compiler, and bi-directional Markdown AST.
- **[Contributing Guide (`CONTRIBUTING.md`)](./CONTRIBUTING.md)** — How to set up your environment, run tests, and submit pull requests.
- **[Security Policy (`SECURITY.md`)](./SECURITY.md)** — How API keys are handled and how to report vulnerabilities.

---

## License

Released under the [MIT License](./LICENSE).
