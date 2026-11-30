<p align="center">
  <img src="public/favicon.svg" width="56" height="56" alt="" />
</p>

<h1 align="center">FoundyCanvas</h1>

<p align="center"><strong>From thought to action.</strong><br/>
A free, open-source, local-first visual workspace for ideas, mind maps and project plans — by DevFoundy.</p>

<p align="center"><a href="https://intouchktakizawa.github.io/Foundy-Canvas/app/"><strong>Open FoundyCanvas →</strong></a> · <a href="https://intouchktakizawa.github.io/Foundy-Canvas/">Website</a></p>

<p align="center">
  <img src="docs/screenshots/canvas-dark.png" alt="FoundyCanvas canvas view with a product roadmap mind map, task nodes and the details panel" width="900" />
</p>

---

## What it is

FoundyCanvas is a place to turn unstructured thoughts into organised, actionable plans without switching tools:

1. **Brainstorm** on an infinite canvas.
2. **Branch** ideas into a mind map with the keyboard (`Tab` for a child, `Enter` for a sibling).
3. **Connect** related concepts with labelled relationships.
4. **Convert** an idea — or a whole branch — into tasks with status, priority, dates and subtasks.
5. **Plan** on a Kanban board or in a task list. All three views share one data model, so a change in one is instantly reflected everywhere.
6. **Export** your work as a `.foundycanvas` file, JSON, Markdown, CSV, PNG or SVG.

There is no account, no server, no analytics and no AI dependency. Everything is stored in your browser.

> **Status: v0.1.0 (Foundation).** The core workflow is implemented and tested. Planned features are listed in [ROADMAP.md](ROADMAP.md) and are not shown in the interface until they work.

## Features (v0.1.0)

| Area             | What works today                                                                                                                                                                                                                                                                                           |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Canvas**       | Infinite pan/zoom (mouse, trackpad, touch), select & hand tools, `Space`+drag panning, rubber-band multi-select, drag, copy/cut/paste (plain text pastes as ideas), duplicate, delete, snap to grid, minimap, fit view, canvas lock, context menus, keyboard navigation between nodes, align & distribute. |
| **Nodes**        | Ideas (colour, icon, tags, description), tasks, resizable sticky notes, free text labels.                                                                                                                                                                                                                  |
| **Connections**  | Curved / straight / elbow lines, arrows (none / one-way / both), dashed, colour, labels, semantic relationships (related, depends on, leads to, part of, blocks, references, custom). Duplicate and circular-dependency connections are refused.                                                           |
| **Mind mapping** | Central idea, `Tab`/`Enter` branching, collapse/expand branches, focus on a branch, horizontal / vertical / radial auto layout (always undoable).                                                                                                                                                          |
| **Planning**     | Convert idea ↔ task (no data lost), statuses (Backlog → Blocked), priorities, start & due dates, progress (manual or from subtasks), subtasks, dependencies with "waiting on" indicators that are kept separate from the manual _Blocked_ status, overdue markers.                                         |
| **Views**        | Canvas, Kanban board (drag & drop with mouse, touch and keyboard; quick add; filter & sort), task list (inline editing, sortable columns, bulk actions). Filters are remembered per project and per view.                                                                                                  |
| **Projects**     | Dashboard with real progress and upcoming deadlines, recent & favourite projects, folders, rename, duplicate, archive/restore, delete with confirmation, 16 built-in templates, save any project as a custom template, clearly labelled sample project.                                                    |
| **Data**         | IndexedDB autosave with save status, undo/redo history, reload recovery, versioned `.foundycanvas` format with validation, full backup & restore, storage usage, persistent-storage request, clear-all with typed confirmation.                                                                            |
| **Interface**    | Light / dark / system theme, five accent colours, density, reduced motion, command palette (`⌘/Ctrl K`) with fuzzy search across projects, nodes, commands and templates, distraction-free mode, keyboard-shortcut reference, responsive layout with a bottom-sheet inspector on phones.                   |
| **Offline**      | Installable PWA; the app shell is cached by a service worker and updates are offered, never forced.                                                                                                                                                                                                        |

<p>
  <img src="docs/screenshots/board-dark.png" alt="Kanban board view" width="440" />
  <img src="docs/screenshots/dashboard-light.png" alt="Dashboard in light theme" width="440" />
</p>

## Getting started

Requirements: **Node.js 20.19+ or 22.12+** (required by Vite 8; developed with Node 26) and npm.

```bash
git clone https://github.com/IntouchKtakizawa/Foundy-Canvas.git
cd Foundy-Canvas
npm install
npm run dev
```

Open <http://localhost:5173/app/> for the app, or <http://localhost:5173/> for the landing page.

### Scripts

| Command             | Purpose                                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------------------------- |
| `npm run dev`       | Development server with hot reload.                                                                         |
| `npm run build`     | Type-check, then build the production bundle into `dist/`.                                                  |
| `npm run preview`   | Serve the production build locally (port 4173).                                                             |
| `npm run typecheck` | TypeScript in strict mode, no emit.                                                                         |
| `npm run lint`      | ESLint.                                                                                                     |
| `npm run format`    | Prettier.                                                                                                   |
| `npm test`          | Unit tests (Vitest).                                                                                        |
| `npm run test:e2e`  | End-to-end tests (Playwright; builds and serves the app). Run `npx playwright install chromium` once first. |
| `npm run icons`     | Regenerate the PNG app icons from the SVG mark.                                                             |
| `npm run check`     | Type-check, lint, unit tests and build in one go.                                                           |

### Deployment

The live site is published to GitHub Pages with `npm run deploy:gh-pages` (builds, tests, and pushes `dist/` to the `gh-pages` branch).

The build in `dist/` is fully static and uses relative paths, so it can be served from a domain root or a sub-path (for example GitHub Pages) without configuration. The landing page is `index.html`; the app lives at `app/` and uses hash-based routing, so no server rewrites are needed.

## Technology

React 19 · TypeScript (strict) · Vite · Tailwind CSS · React Flow (xyflow) · Zustand · Dexie.js (IndexedDB) · Radix UI primitives · dnd-kit · Motion · Lucide · Zod · Vitest · Playwright · ESLint · Prettier.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/DATA_MODEL.md](docs/DATA_MODEL.md) for how it fits together.

## Privacy

- No account, sign-in, advertising, analytics or trackers.
- Your projects are stored only in this browser's IndexedDB. Nothing is uploaded; exports go straight to your downloads.
- Browser storage is **not a cloud backup**. Clearing site data or uninstalling the browser removes it. Use _Settings → Data → Export all projects_ regularly.
- Imported files are validated; text is always rendered as text, never as HTML.

## Documentation

- [User guide](docs/USER_GUIDE.md) · [Keyboard shortcuts](docs/KEYBOARD_SHORTCUTS.md)
- [Architecture](docs/ARCHITECTURE.md) · [Data model & file format](docs/DATA_MODEL.md) · [Testing](docs/TESTING.md)
- [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

## Contributing

Issues and pull requests are welcome — please read [CONTRIBUTING.md](CONTRIBUTING.md) first.

## License

[MIT](LICENSE). FoundyCanvas is made by **DevFoundy**.
