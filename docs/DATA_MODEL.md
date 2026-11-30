# Data model & file format

Source of truth: [`src/types/domain.ts`](../src/types/domain.ts).

## Entities

### Project

| Field                                    | Type          | Notes                                                                                                                            |
| ---------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `id`                                     | UUID          | Stable identifier.                                                                                                               |
| `name`, `description`                    | string        | ≤ 200 / 2,000 chars.                                                                                                             |
| `folderId`                               | UUID \| null  | Optional folder.                                                                                                                 |
| `favorite`, `archived`                   | boolean       | Archived projects are hidden from Home but kept.                                                                                 |
| `isSample`                               | boolean       | App-created sample content, shown with a _Sample_ label.                                                                         |
| `view`                                   | object        | Per-project view state: `activeView` (`canvas`/`kanban`/`list`), saved canvas `viewport`, and Kanban / list filters and sorting. |
| `createdAt`, `updatedAt`, `lastOpenedAt` | ISO timestamp | `updatedAt` changes when content is saved.                                                                                       |

### CanvasNode

| Field                    | Type                                                                                                               | Notes                                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `id`, `projectId`        | UUID                                                                                                               |                                                                                                       |
| `kind`                   | `idea` \| `task` \| `sticky` \| `text`                                                                             |                                                                                                       |
| `position`               | `{ x, y }`                                                                                                         | Flow coordinates.                                                                                     |
| `width`, `height`        | number \| null                                                                                                     | Only set when a node was resized (sticky notes); otherwise sized by content.                          |
| `title`, `description`   | string                                                                                                             | Sticky notes keep their text in `description`.                                                        |
| `color`                  | `neutral` \| `orange` \| `amber` \| `lime` \| `green` \| `teal` \| `sky` \| `blue` \| `violet` \| `pink` \| `rose` |                                                                                                       |
| `icon`                   | one of 16 icon keys or `none`                                                                                      |                                                                                                       |
| `tags`                   | string[]                                                                                                           | Normalised: trimmed, no leading `#`, ≤ 32 chars, unique.                                              |
| `collapsed`              | boolean                                                                                                            | Hides mind-map descendants.                                                                           |
| `task`                   | TaskFields \| null                                                                                                 | Present for tasks. **Kept when a task is converted back to an idea** so converting again restores it. |
| `createdAt`, `updatedAt` | ISO timestamp                                                                                                      |                                                                                                       |

### TaskFields

| Field                  | Type                                                                            | Notes                                                                 |
| ---------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `status`               | `backlog` \| `todo` \| `in_progress` \| `in_review` \| `completed` \| `blocked` | `blocked` is a _manual_ status.                                       |
| `priority`             | `none` \| `low` \| `medium` \| `high` \| `urgent`                               |                                                                       |
| `startDate`, `dueDate` | `YYYY-MM-DD` \| null                                                            | Local calendar days.                                                  |
| `progress`             | 0–100                                                                           | Manual. Ignored when subtasks exist; completed tasks are always 100%. |
| `subtasks`             | `{ id, title, done }[]`                                                         |                                                                       |
| `completedAt`          | ISO timestamp \| null                                                           | Set when status becomes `completed`, cleared when it leaves.          |
| `boardOrder`           | number                                                                          | Manual ordering inside a Kanban column.                               |

### CanvasEdge

| Field                                 | Type                                                                                         | Notes                                                                                                                                   |
| ------------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `id`, `projectId`, `source`, `target` | UUID                                                                                         |                                                                                                                                         |
| `sourceHandle`, `targetHandle`        | `t` \| `r` \| `b` \| `l` \| null                                                             | Which side of the node the line leaves or enters.                                                                                       |
| `kind`                                | `branch` \| `relation`                                                                       | **Branch** edges form the mind-map hierarchy (source = parent); a node has at most one parent. **Relation** edges are free connections. |
| `relationship`                        | `related` \| `depends_on` \| `leads_to` \| `part_of` \| `blocks` \| `references` \| `custom` |                                                                                                                                         |
| `label`                               | string                                                                                       | ≤ 200 chars.                                                                                                                            |
| `shape`                               | `curved` \| `straight` \| `orthogonal`                                                       |                                                                                                                                         |
| `direction`                           | `none` \| `forward` \| `both`                                                                | Arrowheads.                                                                                                                             |
| `dashed`, `color`                     |                                                                                              |                                                                                                                                         |

### Folder, CustomTemplate, settings

- **Folder**: `{ id, name, collapsed, createdAt }`. Deleting a folder moves its projects to the top level.
- **CustomTemplate**: `{ id, name, description, nodes, edges, createdAt }`, a snapshot of a canvas. Completed tasks are reset to _To do_ when the template is used.
- **Preferences** are stored under the `preferences` key of the `settings` table. Theme and accent are mirrored to `localStorage` only so they can be applied before first paint.

## Derived data (never stored)

| Concept            | Derivation                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------ |
| Mind-map tree      | `buildForest(branch edges)`                                                                      |
| Hidden nodes       | descendants of collapsed nodes                                                                   |
| Dependencies       | `A depends_on B` ⇒ A waits for B; `A blocks B` ⇒ B waits for A. Only task-to-task edges count.   |
| "Waiting on N"     | prerequisites whose status isn't `completed`. Shown separately from the manual `blocked` status. |
| Task progress      | subtasks done ÷ total, else manual value; 100 when completed                                     |
| Project completion | completed tasks ÷ tasks; `null` (not 0%) when there are no tasks                                 |
| Overdue            | `dueDate` before today and not completed                                                         |

## Invariants enforced by the store

- Deleting a node deletes its connections.
- No self-connections and no duplicate connections between the same pair.
- No circular dependencies (`depends_on` / `blocks` between tasks).
- A node has at most one parent branch, and branches can't form cycles.
- Every import, paste, duplicate and template use regenerates all identifiers.

## IndexedDB schema

Database `foundycanvas`, Dexie **version 1**:

| Table       | Primary key | Indexes                                 |
| ----------- | ----------- | --------------------------------------- |
| `projects`  | `id`        | `updatedAt`, `lastOpenedAt`, `folderId` |
| `nodes`     | `id`        | `projectId`, `kind`                     |
| `edges`     | `id`        | `projectId`                             |
| `folders`   | `id`        |                                         |
| `templates` | `id`        | `createdAt`                             |
| `settings`  | `key`       |                                         |

**Migrations**: add a new `this.version(n).stores({...}).upgrade(tx => …)` block in `src/storage/db.ts`. Never modify an existing version. Boolean fields are deliberately not indexed (they are not valid IndexedDB keys).

## `.foundycanvas` file format (schema version 1)

A UTF-8 JSON document:

```json
{
  "format": "foundycanvas",
  "schemaVersion": 1,
  "exportedAt": "2026-11-30T08:00:00.000Z",
  "app": { "name": "FoundyCanvas", "version": "0.1.0" },
  "project": { "id": "…", "name": "Launch plan", "description": "", "view": { … }, … },
  "nodes": [ { "id": "…", "kind": "idea", "position": { "x": 0, "y": 0 }, … } ],
  "edges": [ { "id": "…", "kind": "branch", "source": "…", "target": "…", … } ]
}
```

A **backup** uses `"format": "foundycanvas-backup"` with `projects: [{ project, nodes, edges }]` and `folders: [...]`.

### Import rules

1. The file must be valid JSON with `format` set to `foundycanvas` or `foundycanvas-backup`. Plain `{ project, nodes, edges }` JSON is also accepted.
2. A `schemaVersion` newer than the app supports is **rejected** with a message asking the user to update. Older versions run through `migrateFile()`.
3. Every record is validated with Zod. Invalid enum values fall back to safe defaults. Invalid dates become `null`. Strings are length-limited. Unknown fields are dropped.
4. Nodes that can't be repaired, duplicate ids, and connections to missing nodes are **skipped with a warning shown to the user**, never silently.
5. A second parent branch on the same node is kept as a plain connection.
6. The result is always stored as a **new workspace with fresh ids**, so importing the same file twice never collides or overwrites anything.

### Other formats

| Format    | Direction       | Notes                                                                                                                                                                                                                                          |
| --------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| JSON      | export          | Same content as `.foundycanvas`.                                                                                                                                                                                                               |
| Markdown  | export / import | Export: depth-first outline (`- [ ]` for tasks, with priority and due date), plus a _Connections_ section. Import: headings and nested bullets become a mind map, the first `#` heading names the project, and `- [ ]` / `- [x]` become tasks. |
| CSV       | export          | Tasks only: title, status, priority, dates, progress, subtasks, tags, description. Formula-like cells are escaped.                                                                                                                             |
| PNG / SVG | export          | Whole canvas or the current selection, without handles or other controls.                                                                                                                                                                      |
