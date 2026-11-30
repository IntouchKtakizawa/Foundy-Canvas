import type { ID } from '@/types/domain';
import type { Forest } from './tree';
import { descendantsOf } from './tree';

export type LayoutDirection = 'horizontal' | 'vertical' | 'radial';

export interface Size {
  width: number;
  height: number;
}

export interface LayoutInput {
  forest: Forest;
  roots: ID[];
  positionOf: (id: ID) => { x: number; y: number };
  sizeOf: (id: ID) => Size;
  /** Nodes whose children should not be laid out (collapsed branches). */
  isCollapsed?: (id: ID) => boolean;
  direction: LayoutDirection;
  gapMain?: number; // distance between depth levels
  gapCross?: number; // distance between siblings
}

/**
 * Tidy-tree layout. Each root stays where it is; its descendants are arranged around it.
 * Returns only the positions that change, so callers can apply them as a single undoable step.
 */
export function layoutTrees(input: LayoutInput): Map<ID, { x: number; y: number }> {
  const result = new Map<ID, { x: number; y: number }>();
  for (const root of input.roots) {
    if (input.direction === 'radial') radial(input, root, result);
    else tidy(input, root, result);
  }
  return result;
}

function visibleChildren(input: LayoutInput, id: ID): ID[] {
  if (input.isCollapsed?.(id)) return [];
  return input.forest.childrenOf.get(id) ?? [];
}

function tidy(input: LayoutInput, root: ID, out: Map<ID, { x: number; y: number }>) {
  const horizontal = input.direction === 'horizontal';
  const gapMain = input.gapMain ?? (horizontal ? 72 : 64);
  const gapCross = input.gapCross ?? (horizontal ? 20 : 28);
  // Cross-axis extent of a node: height for horizontal trees, width for vertical ones.
  const cross = (id: ID) => (horizontal ? input.sizeOf(id).height : input.sizeOf(id).width);
  const main = (id: ID) => (horizontal ? input.sizeOf(id).width : input.sizeOf(id).height);

  const spanCache = new Map<ID, number>();
  const guard = new Set<ID>();
  const span = (id: ID): number => {
    const cached = spanCache.get(id);
    if (cached !== undefined) return cached;
    if (guard.has(id)) return cross(id);
    guard.add(id);
    const kids = visibleChildren(input, id);
    const kidsSpan =
      kids.reduce((sum, k) => sum + span(k), 0) + gapCross * Math.max(0, kids.length - 1);
    const value = Math.max(cross(id), kidsSpan);
    spanCache.set(id, value);
    return value;
  };

  const place = (id: ID, mainPos: number, crossCenter: number, depthGuard: Set<ID>) => {
    if (depthGuard.has(id)) return;
    depthGuard.add(id);
    const kids = visibleChildren(input, id);
    if (!kids.length) return;
    const total = kids.reduce((sum, k) => sum + span(k), 0) + gapCross * (kids.length - 1);
    let cursor = crossCenter - total / 2;
    const childMain = mainPos + main(id) + gapMain;
    for (const kid of kids) {
      const s = span(kid);
      const center = cursor + s / 2;
      const pos = horizontal
        ? { x: childMain, y: center - input.sizeOf(kid).height / 2 }
        : { x: center - input.sizeOf(kid).width / 2, y: childMain };
      out.set(kid, roundPos(pos));
      place(kid, horizontal ? pos.x : pos.y, center, depthGuard);
      cursor += s + gapCross;
    }
  };

  const rootPos = input.positionOf(root);
  const rootSize = input.sizeOf(root);
  const rootCenter = horizontal ? rootPos.y + rootSize.height / 2 : rootPos.x + rootSize.width / 2;
  place(root, horizontal ? rootPos.x : rootPos.y, rootCenter, new Set());
}

function radial(input: LayoutInput, root: ID, out: Map<ID, { x: number; y: number }>) {
  const ring = input.gapMain ?? 240;
  const leafCount = new Map<ID, number>();
  const guard = new Set<ID>();
  const leaves = (id: ID): number => {
    const cached = leafCount.get(id);
    if (cached !== undefined) return cached;
    if (guard.has(id)) return 1;
    guard.add(id);
    const kids = visibleChildren(input, id);
    const value = kids.length ? kids.reduce((s, k) => s + leaves(k), 0) : 1;
    leafCount.set(id, value);
    return value;
  };

  const rootPos = input.positionOf(root);
  const rootSize = input.sizeOf(root);
  const cx = rootPos.x + rootSize.width / 2;
  const cy = rootPos.y + rootSize.height / 2;

  const place = (id: ID, depth: number, start: number, end: number, seen: Set<ID>) => {
    if (seen.has(id)) return;
    seen.add(id);
    const kids = visibleChildren(input, id);
    const total = kids.reduce((s, k) => s + leaves(k), 0);
    let angle = start;
    for (const kid of kids) {
      const sweep = ((end - start) * leaves(kid)) / Math.max(1, total);
      const mid = angle + sweep / 2;
      const r = ring * (depth + 1);
      const size = input.sizeOf(kid);
      out.set(
        kid,
        roundPos({
          x: cx + r * Math.cos(mid) - size.width / 2,
          y: cy + r * Math.sin(mid) - size.height / 2,
        }),
      );
      place(kid, depth + 1, angle, angle + sweep, seen);
      angle += sweep;
    }
  };
  place(root, 0, -Math.PI / 2, (3 * Math.PI) / 2, new Set());
}

const roundPos = (p: { x: number; y: number }) => ({ x: Math.round(p.x), y: Math.round(p.y) });

/**
 * Position for a new child of `parent`: to the right (or below), after the last existing child.
 */
export function nextChildPosition(args: {
  parentPos: { x: number; y: number };
  parentSize: Size;
  siblings: { pos: { x: number; y: number }; size: Size }[];
  childSize: Size;
  direction: Exclude<LayoutDirection, 'radial'>;
}): { x: number; y: number } {
  const { parentPos, parentSize, siblings, childSize, direction } = args;
  if (direction === 'vertical') {
    const y = parentPos.y + parentSize.height + 64;
    if (!siblings.length) return { x: parentPos.x + parentSize.width / 2 - childSize.width / 2, y };
    const right = Math.max(...siblings.map((s) => s.pos.x + s.size.width));
    return { x: right + 28, y: Math.max(...siblings.map((s) => s.pos.y)) };
  }
  const x = parentPos.x + parentSize.width + 72;
  if (!siblings.length) return { x, y: parentPos.y + parentSize.height / 2 - childSize.height / 2 };
  const bottom = Math.max(...siblings.map((s) => s.pos.y + s.size.height));
  return { x: Math.min(...siblings.map((s) => s.pos.x)), y: bottom + 20 };
}

/** All node ids affected by laying out the given roots (for history labels / selection). */
export function affectedByLayout(forest: Forest, roots: ID[]): ID[] {
  return roots.flatMap((r) => descendantsOf(forest, r));
}
