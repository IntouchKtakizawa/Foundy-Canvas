import { isEditableTarget } from './platform';

/**
 * Give keyboard focus to a canvas node's wrapper (React Flow renders it with tabindex).
 * Runs on the next task, and never steals focus from a text field that took focus in the
 * meantime (e.g. the editor of a sibling created by a fast Enter press).
 */
export function focusNodeElement(id: string) {
  setTimeout(() => {
    if (isEditableTarget(document.activeElement)) return;
    const el = document.querySelector<HTMLElement>(
      `.react-flow__node[data-id="${CSS.escape(id)}"]`,
    );
    el?.focus({ preventScroll: true });
  }, 0);
}
