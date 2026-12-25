import { resolveSnap, snapPosition, snapResizeDelta, type SnapContext } from './snap';

const free = (position: { x: number; y: number }) => position;

const context = (options: Partial<SnapContext> = {}): SnapContext => ({
  snap: resolveSnap(true)!,
  area: { width: 1000, height: 800 },
  dragBounds: null,
  targets: [],
  ...options,
});

const rect = (x: number, y: number, width = 200, height = 100) => ({ x, y, width, height });
const other = rect(400, 300, 300, 200);

describe('resolveSnap', () => {
  it('is off by default', () => {
    expect(resolveSnap(undefined)).toBeNull();
    expect(resolveSnap(false)).toBeNull();
  });

  it('fills the defaults and takes one grid step or two', () => {
    const defaults = { threshold: 8, edges: true, windows: true, grid: { x: 0, y: 0 } };
    expect(resolveSnap(true)).toEqual(defaults);
    expect(resolveSnap({ grid: 20 })).toEqual({ ...defaults, grid: { x: 20, y: 20 } });
    expect(resolveSnap({ grid: [10, 30], edges: false, threshold: 4 })).toEqual({
      threshold: 4,
      edges: false,
      windows: true,
      grid: { x: 10, y: 30 },
    });
  });
});

describe('snapPosition', () => {
  it.each([
    ['left and top', rect(8, 5), { x: 0, y: 0 }],
    ['right and bottom', rect(793, 707), { x: 800, y: 700 }],
    ['none past the threshold', rect(9, 691), { x: 9, y: 691 }],
  ])('sticks to the edges of the boundary: %s', (_, dragged, expected) => {
    expect(snapPosition(dragged, context(), free)).toEqual(expected);
  });

  it.each([
    ['left to left', 405, 400],
    ['right to right', 497, 500],
    ['left to right', 706, 700],
    ['right to left', 195, 200],
  ])('sticks to another window: %s', (_, x, expected) => {
    const snapped = snapPosition(rect(x, 50), context({ targets: [other] }), free);
    expect(snapped).toEqual({ x: expected, y: 50 });
  });

  it('takes the closest line when several are in reach', () => {
    const targets = [rect(400, 0), rect(406, 0)];
    expect(snapPosition(rect(404, 50), context({ targets }), free).x).toBe(406);
    expect(snapPosition(rect(402, 50), context({ targets }), free).x).toBe(400);
  });

  it('turns edges and windows off one by one', () => {
    const targets = [other];
    const noEdges = context({ targets, snap: resolveSnap({ edges: false })! });
    expect(snapPosition(rect(5, 303), noEdges, free)).toEqual({ x: 5, y: 300 });
    const noWindows = context({ targets, snap: resolveSnap({ windows: false })! });
    expect(snapPosition(rect(5, 303), noWindows, free)).toEqual({ x: 0, y: 303 });
  });

  it('rounds to the grid, unless an edge is in reach', () => {
    const snap = resolveSnap({ grid: [50, 20] })!;
    expect(snapPosition(rect(130, 131), context({ snap }), free)).toEqual({ x: 150, y: 140 });
    expect(snapPosition(rect(407, 131), context({ snap, targets: [other] }), free).x).toBe(400);
  });

  it('sticks to dragBounds, and to nothing beyond them', () => {
    const dragBounds = { minX: 100, maxX: 300 };
    const bound = ({ x, y }: { x: number; y: number }) => ({
      x: Math.min(300, Math.max(100, x)),
      y,
    });
    expect(snapPosition(rect(105, 50), context({ dragBounds }), bound).x).toBe(100);
    // 304 is in reach and closer than 296 would be, but the bounds would pull it back to 300.
    const targets = [rect(304, 300)];
    expect(snapPosition(rect(298, 50), context({ targets }), bound).x).toBe(298);
  });

  it('keeps a grid step inside the bounds', () => {
    const snap = resolveSnap({ grid: 300, edges: false })!;
    const bound = ({ x, y }: { x: number; y: number }) => ({ x: Math.min(800, x), y });
    expect(snapPosition(rect(790, 0), context({ snap }), bound).x).toBe(800);
  });

  it('has no far edge while the boundary is not measured', () => {
    const area = { width: 0, height: 0 };
    expect(snapPosition(rect(-195, 50), context({ area }), free).x).toBe(-195);
  });
});

describe('snapResizeDelta', () => {
  const start = rect(100, 100);

  it('moves only the edges of the handle', () => {
    const targets = [other];
    // The right edge starts at 300, the bottom one at 200.
    const delta = { x: 96, y: 97 };
    const resize = (direction: Parameters<typeof snapResizeDelta>[0]) =>
      snapResizeDelta(direction, start, delta, context({ targets }));

    expect(resize('bottomRight')).toEqual({ x: 100, y: 100 });
    expect(resize('right')).toEqual({ x: 100, y: 97 });
    expect(resize('bottom')).toEqual({ x: 96, y: 100 });
  });

  it('puts the left and top edges on the boundary and on dragBounds', () => {
    const snapped = snapResizeDelta(
      'topLeft',
      start,
      { x: -95, y: -58 },
      {
        ...context(),
        dragBounds: { minY: 40 },
      }
    );
    expect(snapped).toEqual({ x: -100, y: -60 });
  });

  it('puts the moved edge on the grid, wherever the other one is', () => {
    const snap = resolveSnap({ grid: 50 })!;
    const off = rect(110, 110);
    expect(snapResizeDelta('bottomRight', off, { x: 30, y: 20 }, context({ snap }))).toEqual({
      x: 40,
      y: 40,
    });
  });
});
