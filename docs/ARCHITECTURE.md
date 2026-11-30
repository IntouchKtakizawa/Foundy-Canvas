# Architecture

FoundyCanvas is a static, client-only React application. There is no server; the browser is the runtime and IndexedDB is the database.

```
┌──────────────────────────── Presentation (React) ─────────────────────────────┐
│ dashboard/  canvas/ nodes/ edges/  kanban/  planner/  features/{inspector,     │
│ settings, command-palette, workspace}  templates/  components/{ui,layout}      │
└───────────────┬───────────────────────────────────────────────┬───────────────┘
                │ selectors / actions                            │ live queries
┌───────────────▼──────────────── State (Zustand) ──────────┐ ┌──▼──────────────┐
│ documentStore  – the open project: nodes, edges, history  │ │ dexie-react-    │
│ preferencesStore – user settings   uiStore – transient UI │ │ hooks (lists)   │
└───────────────┬───────────────────────────────────────────┘ └──┬──────────────┘
                │ pure functions                                  │
┌───────────────▼────────────── Domain (pure TS) ───────────┐     │
│ domain/ tasks · tree · layout · dependencies · fuzzy ·    │     │
│ subgraph · factories · time        services/ file formats │     │
└───────────────┬───────────────────────────────────────────┘     │
┌───────────────▼──────────── Persistence ──────────────────────────▼─────────────┐
│ storage/autosave (diff-based)  →  storage/repository  →  storage/db (Dexie v1)   │
└──────────────────────────────────────────────────────────────────────────────────┘
```

## Layers

| Layer            | Location                        | Rules                                                                                                                                                                 |
| ---------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Domain**       | `src/domain`, `src/types`       | Pure, framework-free functions and types. All business rules (task progress, dependency cycles, tree derivation, layout, fuzzy search) live here and are unit-tested. |
| **Services**     | `src/services`, `src/templates` | File formats (`projectFile.ts`, `textFormats.ts`), project-level operations (`library.ts`), template instantiation.                                                   |
| **State**        | `src/stores`                    | Zustand stores. `documentStore` is the only writer of document content.                                                                                               |
| **Persistence**  | `src/storage`                   | The only code that touches Dexie. `autosave.ts` bridges the store to the repository.                                                                                  |
| **Presentation** | everything else                 | Components read via narrow selectors and call store actions; no business logic in JSX.                                                                                |

## One document, many views

The open project lives in `useDocument` as two maps: `nodes: Record<ID, CanvasNode>` and `edges: Record<ID, CanvasEdge>`.

- A **task is a node** whose `kind` is `task`. Kanban and the list filter the same map. There is no task table to drift out of sync.
- The **mind-map hierarchy is derived** from `branch` edges every time it's needed (`buildForest`). Parent pointers are never stored, so a deleted edge can't leave stale structure behind.
- The **canvas** derives React Flow nodes in `canvas/useFlowElements.ts`. Derived objects are cached per id, so React Flow only re-renders nodes whose inputs changed. Node components receive only an id and subscribe to their own record.

## Mutations, history and undo

Every user-visible change goes through `commit(label, fn, coalesceKey?)`:

1. The current `{ nodes, edges }` references are pushed onto `past`. Records are immutable, so this is structural sharing and costs only a reference.
2. `fn` returns new maps that replace only the changed records.
3. `future` is cleared. With a `coalesceKey`, rapid edits to the same field within 1.5 s merge into one history entry (typing in the inspector).

Continuous interactions push one `checkpoint()` at the start (drag start, resize start, nudge burst) and then update positions without history. Auto layout, paste and bulk actions are single commits. History is capped at 100 entries and is per session.

`contentVersion` increments on content changes but not on drag or resize. `useContentNodes()` lets panels such as the inspector skip per-frame renders while a node is being dragged.

## Persistence

`storage/autosave.ts` subscribes to the document store and flushes 400 ms after the last change (at most every 2.5 s during continuous edits). Each flush diffs the live maps against the last saved snapshot **by reference**:

- a record whose identity changed, or which is new → `bulkPut`
- an id missing from the live map → `bulkDelete`

All of it is written in one Dexie transaction, so a flush either fully succeeds or leaves the previous state intact. If it fails, the baseline isn't advanced and the next flush retries everything. The save indicator shows _Saved / Unsaved / Saving / Not saved — retry_. Flushes also run on `visibilitychange → hidden`, on `pagehide`, before switching projects and before backups or updates.

Because the diff compares identities, undo, redo, paste, import and template creation persist correctly with no special handling.

## Rendering & performance

- Node components are memoised, subscribe to `nodes[id]` only, and receive derived data (child count, root flag, blocked count) through React Flow's `data`.
- New nodes get `initialWidth/initialHeight` estimates so they're visible (and focusable for inline editing) before React Flow measures them.
- `onlyRenderVisibleElements` switches on above 300 nodes.
- The dashboard, settings and templates load without React Flow. The workspace, board, list, command palette, exporters, Zod and html-to-image are code-split and load on demand.
- Measured numbers are in [TESTING.md](TESTING.md#performance-measurements).

## Keyboard handling

- `hooks/useGlobalShortcuts.ts` owns app-wide shortcuts (palette, undo/redo, distraction-free mode, sidebar, help).
- `canvas/useCanvasKeyboard.ts` owns canvas shortcuts. It only reacts when focus is on the canvas (or nowhere in particular). It never reacts while a text field has focus, a dialog or menu is open, or an inline editor is about to take focus.
- React Flow's built-in delete key is disabled (`deleteKeyCode={null}`) so deletions are undoable store commits.

## Routing & hosting

- `index.html` is the lightweight landing page (plain HTML plus Tailwind, no React). `app/index.html` is the application.
- The app uses hash routing (`/app/#/p/<id>`), so refreshing any screen works on static hosts with no rewrite rules.
- Vite builds with `base: './'`, so the output works from a domain root or a sub-path.
- The service worker (`sw.js`, generated by vite-plugin-pwa/Workbox) is registered from `/app/` against the parent directory. It precaches the shell, and a waiting worker is activated only when the user accepts the update prompt (after flushing autosave).

## Future-proofing

- **Sync/collaboration**: stable UUIDs everywhere, per-record `createdAt`/`updatedAt`, and a single repository boundary (`storage/repository.ts`) where a sync engine could plug in.
- **AI (optional, later)**: changes would be produced as `{ nodes, edges }` fragments and applied through `pasteSubgraph`/`commit`. That gives preview-then-apply and undo for free. Nothing is wired up in v0.1.
- **New node types**: add the kind to `NODE_KINDS`, a component to `nodes/nodeTypes.tsx`, a schema case in `projectFile.ts`, and a size estimate in `factories.ts`.
