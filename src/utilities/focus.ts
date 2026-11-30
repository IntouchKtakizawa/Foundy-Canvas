/** Give keyboard focus to a canvas node's wrapper (React Flow renders it with tabindex). */
export function focusNodeElement(id: string) {
  setTimeout(() => {
    const el = document.querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(id)}"]`);
    el?.focus({ preventScroll: true });
  }, 0);
}
