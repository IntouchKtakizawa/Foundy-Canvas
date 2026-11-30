# Contributing to FoundyCanvas

Thanks for helping make FoundyCanvas better. This project values a reliable, honest product over a long feature list, so please read this short guide first.

## Ground rules

- **Local-first and private.** Never add analytics, trackers, remote fonts, or any network call that sends user content anywhere. New network features need an issue and explicit discussion first.
- **No fake features.** If something isn't finished, keep it out of the interface. Planned work belongs in [ROADMAP.md](ROADMAP.md).
- **One source of truth.** Canvas, board and list views read and write the same document store. Never keep a second copy of task data.
- **Everything undoable.** User-visible changes to a document go through `commit()` in `src/stores/documentStore.ts` so they land in undo history and autosave.
- **Accessible by default.** Keyboard reachable, labelled controls, visible focus, and never colour alone to convey meaning.

## Getting set up

```bash
npm install
npx playwright install chromium   # once, for end-to-end tests
npm run dev
```

## Before you open a pull request

```bash
npm run check        # typecheck + lint + unit tests + build
npm run test:e2e     # end-to-end acceptance tests
```

- Add or update unit tests for domain logic (`src/domain`, `src/services`, stores).
- Add an end-to-end test for any new critical user journey.
- Update the docs you touched (`docs/`, `README.md`) and add an entry to `CHANGELOG.md` under *Unreleased*.
- Keep pull requests focused; one feature or fix per PR.

## Code style

- TypeScript strict mode, no `any`. Prefer small pure functions in `src/domain` and keep React components presentational.
- Prettier formats code (`npm run format`); ESLint must report no errors.
- Components subscribe to the narrowest store slice they need (see `useContentNodes` for the pattern that keeps panels out of per-frame drag renders).
- Schema changes: bump the Dexie version with an `upgrade()` migration and/or `FILE_SCHEMA_VERSION` with a migration in `projectFile.ts`. Never edit an existing schema version.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `perf:`, `docs:`, `test:`, `chore:`).

## Reporting bugs and ideas

Open an issue on GitHub. For bugs, include steps to reproduce, expected and actual behaviour, browser and OS. Please don't attach exported projects that contain private information. For security issues, see [SECURITY.md](SECURITY.md).
