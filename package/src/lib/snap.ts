import { getMovedEdges, type ResizeDirection } from './keyboard-resize';
import type { DragBounds } from './window-constraints';

/** A rectangle in pixels, in the coordinates of the boundary. */
export interface WindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WindowSnapOptions {
  /** Distance in pixels within which an edge sticks. @default 8 */
  threshold?: number;

  /** Stick to the edges of the viewport or container, and to `dragBounds`. @default true */
  edges?: boolean;

  /** Stick to the edges of the other windows of the group, aligned or side by side. @default true */
  windows?: boolean;

  /** Round to a step in pixels, or to `[horizontal, vertical]` steps. An edge within the threshold wins. */
  grid?: number | [number, number];
}

export interface ResolvedSnap {
  threshold: number;
  edges: boolean;
  windows: boolean;
  grid: { x: number; y: number };
}

/** The options with their defaults, or `null` when snapping is off. A grid of `0` is no grid. */
export function resolveSnap(snap: boolean | WindowSnapOptions | undefined): ResolvedSnap | null {
  if (!snap) {
    return null;
  }

  const { threshold = 8, edges = true, windows = true, grid = 0 } = snap === true ? {} : snap;
  const [x, y] = Array.isArray(grid) ? grid : [grid, grid];
  return { threshold, edges, windows, grid: { x, y } };
}

/** What one gesture can stick to. */
export interface SnapContext {
  snap: ResolvedSnap;
  /** Size of the boundary; `0` means not measured, so it has no far edge to stick to. */
  area: { width: number; height: number };
  dragBounds: DragBounds | null;
  targets: WindowRect[];
}

const AXES = {
  x: { size: 'width', min: 'minX', max: 'maxX' },
  y: { size: 'height', min: 'minY', max: 'maxY' },
} as const;

type Axis = keyof typeof AXES;

/** The closest line within the threshold, else the closest grid step, else the value itself. */
function snapValue(value: number, lines: number[], snap: ResolvedSnap, step: number): number {
  let closest: number | null = null;

  for (const line of lines) {
    const distance = Math.abs(line - value);
    if (distance <= snap.threshold && (closest === null || distance < Math.abs(closest - value))) {
      closest = line;
    }
  }

  return closest ?? (step > 0 ? Math.round(value / step) * step : value);
}

/** Both edges of each target: aligned with it, or side by side. */
const getTargetLines = (axis: Axis, { snap, targets }: SnapContext): number[] =>
  snap.windows ? targets.flatMap((rect) => [rect[axis], rect[axis] + rect[AXES[axis].size]]) : [];

/** The lines a left or top edge can sit on: the boundary's near edge, `dragBounds`, the targets. */
function getStartLines(axis: Axis, context: SnapContext): number[] {
  const { snap, dragBounds } = context;
  const { min, max } = AXES[axis];
  const bounds = [dragBounds?.[min], dragBounds?.[max]].filter((line) => line !== undefined);

  return [...(snap.edges ? [0, ...bounds] : []), ...getTargetLines(axis, context)];
}

/** The lines a right or bottom edge can sit on. `dragBounds` limits the position, not this edge. */
function getEndLines(axis: Axis, context: SnapContext): number[] {
  const farEdge = context.area[AXES[axis].size];

  return [
    ...(context.snap.edges && farEdge > 0 ? [farEdge] : []),
    ...getTargetLines(axis, context),
  ];
}

/**
 * Snaps a dragged rectangle: whichever of its edges is closest to a line sticks to it. `bound`
 * applies the drag limits, and a line it would pull the rectangle away from is not one to stick to.
 */
export function snapPosition(
  rect: WindowRect,
  context: SnapContext,
  bound: (position: { x: number; y: number }) => { x: number; y: number }
): { x: number; y: number } {
  const origin = { x: rect.x, y: rect.y };

  const along = (axis: Axis) => {
    const length = rect[AXES[axis].size];
    const lines = [
      ...getStartLines(axis, context),
      ...getEndLines(axis, context).map((line) => line - length),
    ].filter((line) => bound({ ...origin, [axis]: line })[axis] === line);

    return snapValue(rect[axis], lines, context.snap, context.snap.grid[axis]);
  };

  return bound({ x: along('x'), y: along('y') });
}

/**
 * Snaps the edges a resize handle moves: returns the pointer's travel that puts them on the line.
 * The size limits are applied to it afterwards, so they win.
 */
export function snapResizeDelta(
  direction: ResizeDirection,
  start: WindowRect,
  delta: { x: number; y: number },
  context: SnapContext
): { x: number; y: number } {
  const { horizontal, vertical } = getMovedEdges(direction);

  const along = (axis: Axis, movesStart: boolean) => {
    const from = movesStart ? start[axis] : start[axis] + start[AXES[axis].size];
    const lines = movesStart ? getStartLines(axis, context) : getEndLines(axis, context);
    return snapValue(from + delta[axis], lines, context.snap, context.snap.grid[axis]) - from;
  };

  return {
    x: horizontal ? along('x', horizontal === 'left') : delta.x,
    y: vertical ? along('y', vertical === 'top') : delta.y,
  };
}
