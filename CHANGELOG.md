# Changelog

All notable changes to FoundyCanvas are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [0.1.0] — Foundation (unreleased)

First public foundation release.

### Added

- **Workspace shell**: resizable, collapsible sidebar with recent projects and folders; top bar with breadcrumb, editable project name, save status, undo/redo, view switcher, search, export, project menu, distraction-free and full-screen modes; right-hand details panel (bottom sheet on phones).
- **Dashboard**: greeting, quick create, recent / favourite / recently modified projects with real thumbnails and task progress, upcoming deadlines across projects, featured templates, local-storage notice.
- **Project management**: create, rename, duplicate, favourite, archive / restore, delete with confirmation, folders, import, sample project (clearly labelled).
- **Infinite canvas** (React Flow): idea, task, sticky-note and text nodes; four-sided connection handles; select and hand tools; `Space`-drag panning; multi-select; drag; resize sticky notes; snap to grid; minimap; fit view; zoom controls; canvas lock; context menus; copy / cut / paste (plain text becomes ideas); duplicate; align & distribute; spatial keyboard navigation.
- **Connections**: curved / straight / elbow shapes, arrows, dashed lines, colours, labels, semantic relationship types; duplicate, self and circular-dependency connections are rejected.
- **Mind mapping**: `Tab` child, `Enter` sibling, collapse / expand, focus on branch, horizontal / vertical / radial auto layout as a single undoable step.
- **Planning**: idea ↔ task conversion without data loss, convert a whole branch, statuses, priorities, start / due dates, manual or subtask-derived progress, subtasks, dependency tracking ("waiting on") separate from the manual _Blocked_ status, overdue indicators.
- **Kanban board**: drag & drop (mouse, touch, keyboard), quick add per column, filter by text / priority / tag, sort, show / hide completed.
- **Task list**: sortable table, inline editing of title, status, priority, due date and tags, bulk status / priority / delete.
- **Command palette** (`⌘/Ctrl K`): fuzzy search with highlighting across commands, nodes in every project, projects and templates; type filters; recent searches.
- **Templates**: 16 built-in templates across software, education, creative and personal categories; save any project as a custom template.
- **Persistence**: IndexedDB (Dexie) with versioned schema, debounced diff-based autosave, flush on tab hide / close, reload recovery, storage usage and persistence request, full backup / restore, clear-all with typed confirmation.
- **Import / export**: versioned `.foundycanvas` / JSON with validation and per-item warnings, Markdown outline export and import, tasks as CSV (formula-injection safe), PNG and SVG image export (whole canvas or selection).
- **Settings**: theme, accent colour, density, motion, grid, scroll behaviour, default connection style, mind-map direction, snap, minimap, default task status / priority, date format, data management, about.
- **PWA**: web manifest, original icons, service worker caching the app shell, update prompt that saves work before reloading.
- **Landing page** with product introduction, accurate preview, privacy and open-source information and FAQ.
- **Tests**: 37 unit tests (domain logic, store, persistence, file formats) and 4 Playwright end-to-end tests including the full 16-step acceptance workflow and keyboard-only board moves.

[0.1.0]: https://github.com/IntouchKtakizawa/Foundy-Canvas
