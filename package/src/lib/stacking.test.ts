import {
  bringToFront,
  placeInStack,
  removeFromStack,
  sendToBack,
  toStackOrder,
  updateInStack,
  type StackItem,
} from './stacking';

const item = (id: string, options: Partial<StackItem> = {}): StackItem => ({
  id,
  priority: 0,
  zIndex: options.initialZIndex ?? 200,
  initialZIndex: 200,
  ...options,
});

const build = (...items: StackItem[]) => items.reduce(placeInStack<StackItem>, []);
const order = (items: StackItem[]) => toStackOrder(items).map(({ id }) => id);
const values = (items: StackItem[]) =>
  Object.fromEntries(items.map(({ id, zIndex }) => [id, zIndex]));

/** Every value above those of a lower priority, and none out of the paint order. */
const expectPainted = (items: StackItem[], ids: string[]) => {
  expect(order(items)).toEqual(ids);
  const painted = toStackOrder(items).map(({ zIndex }) => zIndex);
  expect(painted).toEqual([...painted].sort((a, b) => a - b));
  expect(new Set(painted).size).toBe(painted.length);
};

describe('stacking', () => {
  it('leaves windows of the same priority on their own z-index until one is focused', () => {
    const stack = build(item('a'), item('b'), item('c', { initialZIndex: 500 }));
    expect(values(stack)).toEqual({ a: 200, b: 200, c: 500 });
  });

  it('puts the focused one on top, one above the highest', () => {
    const stack = bringToFront(build(item('a'), item('b')), 'a');
    expect(values(stack)).toEqual({ a: 201, b: 200 });
    expect(order(stack)).toEqual(['b', 'a']);
  });

  it('changes nothing when the focused one is already on top', () => {
    const stack = bringToFront(build(item('a'), item('b')), 'a');
    expect(bringToFront(stack, 'a')).toBe(stack);
    expect(bringToFront(stack, 'missing')).toBe(stack);
  });

  it('keeps a higher priority above, whatever is focused', () => {
    let stack = build(item('palette', { priority: 1 }), item('a'), item('b'));
    expectPainted(bringToFront(stack, 'a'), ['b', 'a', 'palette']);

    for (const id of ['a', 'b', 'palette', 'a', 'a', 'b']) {
      stack = bringToFront(stack, id);
    }
    expectPainted(stack, ['a', 'b', 'palette']);
  });

  it('orders by focus within one priority, and takes negative ones', () => {
    let stack = build(
      item('p', { priority: 2 }),
      item('q', { priority: 2 }),
      item('a'),
      item('wallpaper', { priority: -1 })
    );
    stack = bringToFront(bringToFront(stack, 'p'), 'wallpaper');
    expectPainted(stack, ['wallpaper', 'a', 'q', 'p']);
  });

  it('places a late, higher window above those already focused', () => {
    let stack = build(item('a'), item('b'));
    stack = bringToFront(bringToFront(stack, 'a'), 'b');
    stack = placeInStack(stack, item('palette', { priority: 1 }));
    expectPainted(stack, ['a', 'b', 'palette']);
  });

  it('places a window opened again where its z-index says, not on top', () => {
    let stack = build(item('a'), item('b'), item('c'));
    stack = bringToFront(bringToFront(stack, 'a'), 'b');
    const again = placeInStack(removeFromStack(stack, 'c'), item('c'));
    expect(order(again)).toEqual(['c', 'a', 'b']);
    // It has to be raised by a focus, though it is the last one added.
    expectPainted(bringToFront(again, 'c'), ['a', 'b', 'c']);
  });

  it('follows a priority that changes, without focusing', () => {
    let stack = bringToFront(build(item('a'), item('b'), item('c')), 'c');
    stack = updateInStack(stack, 'a', { priority: 1 });
    expect(order(stack)).toEqual(['b', 'c', 'a']);
    expect(stack.map(({ id }) => id)).toEqual(['a', 'b', 'c']);
    expect(values(stack).a).toBeGreaterThan(values(stack).c);
  });

  it('numbers all of them again at maxZIndex, with the focused one still on top', () => {
    const limits = { initialZIndex: 100, maxZIndex: 103 };
    let stack = build(item('a', limits), item('b', limits), item('c', limits));

    for (const id of ['a', 'b', 'c', 'a', 'b', 'c', 'a']) {
      stack = bringToFront(stack, id);
      expect(order(stack).at(-1)).toBe(id);
      const { [id]: focused, ...others } = values(stack);
      expect(focused).toBeLessThanOrEqual(103);
      expect(Math.max(...Object.values(others))).toBeLessThan(focused);
    }
  });

  it('never passes maxZIndex, even with more windows than values', () => {
    const limits = { initialZIndex: 1, maxZIndex: 2 };
    let stack = build(item('a', limits), item('b', limits), item('c', limits));
    stack = bringToFront(bringToFront(stack, 'a'), 'b');
    expect(Math.max(...Object.values(values(stack)))).toBe(2);
    expect(order(stack)).toEqual(['c', 'a', 'b']);
  });

  it('keeps a raised initialZIndex when it numbers them again', () => {
    let stack = build(item('a', { maxZIndex: 201 }), item('high', { initialZIndex: 500 }));
    stack = bringToFront(stack, 'high');
    stack = bringToFront(stack, 'a');
    // `a` cannot go above `high` without passing its own limit, which wins.
    expect(values(stack)).toEqual({ high: 500, a: 201 });
  });

  it('sends one behind the others of its priority only', () => {
    let stack = build(item('low', { priority: -1 }), item('a'), item('b'), item('c'));
    stack = ['a', 'b', 'c'].reduce(bringToFront<StackItem>, stack);
    stack = sendToBack(stack, 'c');
    expectPainted(stack, ['low', 'c', 'a', 'b']);
    expect(sendToBack(stack, 'missing')).toBe(stack);
  });
});
