## Summary

<!-- Briefly describe what this Pull Request changes and why. -->

## Area of Change

- [ ] Outliner Canvas / Miller Columns (`src/features/outliner`, `src/components`)
- [ ] XState Statecharts (`src/machines`, `src/features/**/Machine.ts`)
- [ ] Deterministic Context Slice Compiler (`src/lib/contextCompiler.ts`)
- [ ] Context Slice Worktree Studio & Agent Server (`src/lib/sliceSessionEngine.ts`, `server.ts`)
- [ ] Bi-directional Markdown Engine (`src/lib/markdownEngine.ts`)
- [ ] Documentation / Open-Source Tooling

## Verification Checklist

- [ ] `npm run lint` passes with 0 errors
- [ ] `npm test` passes all unit and state-machine test suites
- [ ] `npm run build` compiles cleanly
- [ ] Added or updated Vitest tests in `src/test/features/` for any behavioral changes
