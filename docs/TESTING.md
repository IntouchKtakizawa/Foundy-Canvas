# Testing

## How to run

```bash
npm test                          # unit tests (Vitest, jsdom + fake-indexeddb)
npx playwright install chromium   # once
npm run test:e2e                  # builds the app, serves it, runs Playwright
npm run check                     # typecheck + lint + unit tests + production build
```

## Unit tests — `tests/unit/` (37 tests)

| File                  | Covers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `domain.test.ts`      | Task progress (manual, subtask-derived, completed), `completedAt` consistency, idea ↔ task round trip without data loss, overdue rules, project stats (incl. `null` completion when there are no tasks), sorting (undated tasks last), filtering, tag normalisation, forest building and sibling order, branch-cycle detection, collapse visibility, outlines, horizontal / vertical / radial layout, dependency mapping and cycle prevention, fuzzy matching and highlight segments, subgraph cloning with fresh ids, calendar-day arithmetic. |
| `store.test.ts`       | Child/sibling creation with branch edges, undo/redo of task completion and conversion, edit coalescing, deletion cascades and undo, connection validation (self, duplicate, circular dependency), status changes in history, auto layout as one undo step, duplication with fresh ids, collapse auto-expansion.                                                                                                                                                                                                                                 |
| `persistence.test.ts` | IndexedDB round trip and cascade delete, diff-based autosave of edits, deletes **and undo**, export → import as a separate workspace with new ids, malformed / future-version file rejection, per-record repair with warnings, backup round trip, Markdown export/import (including headings after bullets), CSV escaping and formula protection.                                                                                                                                                                                               |

## End-to-end tests — `tests/e2e/acceptance.spec.ts` (4 tests)

Run against the **production build** (`vite build && vite preview`) in Chromium.

1. **V0.1 acceptance workflow**: every step of spec §38. Open app → create project → central idea → child ideas via `Tab`/`Enter` → drag a node → convert to task → set priority and deadline → open Board → drag the card to _In progress_ → back on the canvas the status shows _In progress_ → complete → undo / redo → reload with nothing lost → export a `.foundycanvas` file (real download) → import it as a separate workspace through the file chooser → switch dark / light theme.
2. **Typing never triggers canvas shortcuts**: typing words containing `i t n x` in a node editor or the project-name field creates no nodes.
3. **Templates create real content**: a template produces editable nodes and tasks visible in the list view.
4. **Board cards move with the keyboard only**: `Space`, `→`, `Space` moves a card to the next column, and the screen-reader announcements name the task and column.

Stability check: `npx playwright test --repeat-each=5` → **20 / 20 passed** (2026-11-30).

## Results at the time of writing (v0.1.0, 2026-11-30)

| Check                   | Result                                                                                                                                          |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `tsc --noEmit` (strict) | ✅ 0 errors                                                                                                                                     |
| ESLint                  | ✅ 0 errors, 16 warnings (all `react-refresh/only-export-components`: files exporting helpers next to components; affects hot reload only)      |
| Vitest                  | ✅ 35 / 35                                                                                                                                      |
| Playwright              | ✅ 3 / 3 (and 24 / 24 with `--repeat-each=8`)                                                                                                   |
| Production build        | ✅ (main chunk ≈ 184 kB gzip, workspace chunk ≈ 126 kB gzip; Vite warns that it's over 500 kB minified, mostly React DOM, the router and Dexie) |

## Manual QA performed

In Chromium via the in-app browser and scripted Playwright sessions:

- Mind-map keyboard flow, inline editing, conversion, inspector edits, Kanban drag & drop, list inline editing, undo/redo, reload recovery, theme switching, command palette (cross-project node search and deep linking), dashboard cards and deadlines, templates, mobile width (375 px) layout with the bottom-sheet inspector.
- **Leaving with unsaved changes**: reloading inside the autosave debounce shows the browser's leave-page confirmation; staying lets the save finish and the change persists. ✅
- **Offline**: production build → service worker active → network offline → reload shows the project → a node added offline survives another offline reload. ✅

Bugs found and fixed during QA: inline editor not focusing new nodes (keystrokes fell through to shortcuts); view switch blocked by an exit animation; Kanban auto-scroll dropping cards in the wrong column; `lastOpenedAt` overwritten by autosave; the service worker and manifest resolved to `/app/…` (404) under the relative base; a focus race that could turn fast typing into shortcuts; a multi-select colour change that could undo a drag; a possible lost edit when closing the tab within the save debounce; board drag announcements that read internal ids aloud.

## Known issues

- Two browser tabs editing the same project: the last tab to save wins for the project record and for any node edited in both. There's no cross-tab sync yet.
- History (undo/redo) is per session and isn't kept across reloads.
- At 1,000 nodes, dragging drops some frames (see below).

## Not yet verified

- Firefox and Safari (only Chromium has been tested)
- Real touch devices (pinch zoom, long-press menus and the touch drag sensor were not tested on hardware)
- Screen readers (labels, roles and live regions are implemented but haven't been tried with VoiceOver or NVDA)
- PWA installation flow and the update prompt with a real second deployment
- Storage-quota-exceeded handling (the error path is implemented and messaged, but not simulated)
- The MacBook Air M2 / 8 GB target hardware (measurements below are from an M1 Pro / 16 GB)

## Performance measurements

Method: a script generates a project with N nodes (tree of ideas and tasks with branch edges), imports it through the UI in headless Chromium (1440×900, production build) and measures:

- time from choosing the file to the canvas showing nodes
- frame intervals (`requestAnimationFrame`) while dragging one node across 60 pointer moves
- JS heap after the drag

Hardware: Apple M1 Pro, 16 GB RAM. Headless Chromium 159.

| Nodes | Import + open | Nodes in DOM      | Drag frame p50 | Drag frame p95 | JS heap |
| ----- | ------------- | ----------------- | -------------- | -------------- | ------- |
| 100   | 0.83 s        | 100               | 16.7 ms        | 16.7 ms        | 23 MB   |
| 500   | 0.85 s        | 178 (virtualised) | 16.7 ms        | 16.8 ms        | 38 MB   |
| 1,000 | 1.01 s        | 445 (virtualised) | 16.7 ms        | 33.4 ms        | 54 MB   |

Before the "details panel out of per-frame renders" change (commit `ea9fa1c`), the 500-node p95 was 33.4 ms and the 1,000-node p95 was 50 ms.

**Interpretation**: 100–500 nodes drag at a steady 60 fps on this machine. At 1,000 nodes (the stretch target) dragging still drops some frames. The remaining per-frame work is inside React Flow's controlled-node reconciliation, so this stays open for v0.5. Slower hardware will be slower; these numbers aren't a guarantee for the 8 GB M2 Air target.
