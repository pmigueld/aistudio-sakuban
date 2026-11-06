# Contributing to Sakuban (策盤)

Thank you for your interest in contributing to **Sakuban**! Whether you are fixing a bug, refining the Miller-column ergonomics, improving the deterministic Context Slice compiler, or adding new agentic worktree integrations, your contributions are welcome.

---

## Development Setup

1. **Fork & Clone the Repository**
   ```bash
   git clone https://github.com/<your-username>/sakuban.git
   cd sakuban
   ```

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Configure Local Environment**
   ```bash
   cp .env.example .env
   ```
   *(Optional)* Add your `GEMINI_API_KEY` in `.env` to test live Gemini responses on `/api/agent/slice-turn`. All unit tests and offline slice features work without an API key.

4. **Start the Development Server**
   ```bash
   npm run dev
   ```
   The full-stack Express + Vite server will start on [http://localhost:3000](http://localhost:3000).

---

## Architectural Guidelines

Before opening a pull request, please review [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) and adhere to these core conventions:

1. **Statecharts First (`XState v5`)**:
   - Avoid scattering complex UI interaction state across ad-hoc `useState` hooks when it belongs in `workspaceMachine`, `preferencesMachine`, `decomposeMachine`, or the outliner feature actors.
   - All state transitions should be deterministic and testable headlessly via `createActor`.
2. **Deterministic Context Slicing**:
   - Changes to `src/lib/contextCompiler.ts` must preserve strict determinism (same card tree input $\rightarrow$ byte-identical XML and Markdown output) and never leak sibling cards into a single-card context slice.
3. **Lossless Markdown Round-Tripping**:
   - Any new card metadata added to `CardNode` must be tested for round-trip serialization in `markdownToTree()` and `treeToMarkdown()` (`src/lib/markdownEngine.ts`), while keeping exported Markdown clean and human-readable.
4. **Zero Client-Side Secret Exposure**:
   - Never expose API keys in client-side code (`src/`). All LLM or external agent calls must route through server-side proxy endpoints in `server.ts`.

---

## Testing & Verification

Every pull request must pass typechecking, unit/statechart tests, and production compilation before merge:

```bash
# Run the full CI pipeline in one command (typecheck + tests + build)
npm run ci

# Or run individual steps:
npm run lint    # 1. Typecheck with TypeScript
npm test        # 2. Run the Vitest test suite
npm run build   # 3. Verify the production Vite build
```

When adding a new feature or fixing a bug, please add corresponding tests under `src/test/features/`.

---

## Pull Request Process

1. Create a descriptive feature branch from `main` (e.g., `feat/slice-diff-filter` or `fix/link-autocomplete-escape`).
2. Keep commits focused and write clear, imperative commit messages (Conventional Commits preferred: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`).
3. Ensure `npm run lint`, `npm test`, and `npm run build` succeed locally.
4. Open a Pull Request filling out the PR template with a summary of changes and verification steps.

---

## License

By contributing to Sakuban, you agree that your contributions will be licensed under the [MIT License](./LICENSE).
