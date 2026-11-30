# Roadmap

FoundyCanvas is built in phases. A feature only appears in the interface once it works end to end. This file is the source of truth for what is planned.

Legend: ✅ shipped · 🟡 partly shipped · ⬜ planned

## v0.1.0 — Foundation ✅

Application shell, dashboard, project management, infinite canvas, idea / task / sticky / text nodes, connections, mind-map branching, Kanban, task list, synchronised task data, undo/redo, autosave, JSON/`.foundycanvas` import & export, light/dark themes, keyboard shortcuts, unit & E2E tests.

Shipped early from later phases: command palette with global search, 16 templates + custom templates, Markdown / CSV / PNG / SVG export, Markdown outline import, backups, PWA shell, branch focus mode, dependency indicators, alignment tools, landing page.

## v0.2.0 — Planning

- ⬜ Calendar view (month/week) with drag-to-reschedule
- ⬜ Timeline (Gantt-style) view with day/week/month scales and dependency lines
- ⬜ Milestone node type with progress derived from linked tasks
- 🟡 Advanced task properties — *shipped:* start date, subtasks, progress; *planned:* estimated duration/effort
- 🟡 Task dependencies — *shipped:* depends-on / blocks connections, cycle prevention, "waiting on" indicators; *planned:* dependency lines in the timeline
- ⬜ Project analytics (status & priority distribution, completion over time from real `completedAt` data — no invented history)
- ⬜ Quick Capture (global in-app shortcut) and Inbox
- ⬜ CSV task import

## v0.3.0 — Creative tools

- ⬜ Frames (titled, coloured, collapsible, exportable)
- ⬜ Group node and ungroup; lock / hide / z-order
- ⬜ Freehand drawing (pen, highlighter, eraser)
- ⬜ Shapes and flowchart symbols
- ⬜ Rich-text node (headings, lists, checklists, code, links — sanitised)
- ⬜ Image node (upload & clipboard paste, stored as compressed blobs in IndexedDB)
- ⬜ Code node with syntax highlighting
- ⬜ Decision node with labelled outgoing branches
- ⬜ Link node (no remote metadata fetching)
- ⬜ Alignment guides while dragging; match dimensions

## v0.4.0 — Knowledge management

- ⬜ Internal links to other projects and nodes, backlinks
- ⬜ Global tag management
- ⬜ Related-node suggestions from explicit tags/references
- ⬜ Knowledge graph view generated from real cross-project links
- 🟡 Global search — *shipped:* palette searches nodes across all projects
- 🟡 Focus mode — *shipped:* distraction-free mode and branch focus; *planned:* presentation mode
- ⬜ Outline view (accessible hierarchical text view of the canvas)

## v0.5.0 — Accessibility & distribution

- ⬜ Advanced mobile gestures and bottom sheets for menus
- 🟡 PWA — *shipped:* manifest, icons, cached shell, update prompt; *planned:* verified offline test in CI
- ⬜ PDF export
- ⬜ Performance work for 1,000+ node canvases (current measurements in [docs/TESTING.md](docs/TESTING.md))
- ⬜ Accessibility audit with assistive technology

## Later

- Optional AI assistance (opt-in, previewed before applying, nothing sent without explicit consent)
- Collaboration architecture (sync, comments, presence) — the data model already uses stable UUIDs and per-record timestamps to make this possible

## v1.0.0 — Stable

Released only when persistence has been extensively tested, documentation is complete and there are no major usability issues.
