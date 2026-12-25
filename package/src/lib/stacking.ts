/**
 * Stacking shared by stand-alone windows and `Window.Group`: by priority first, then by focus.
 * Items are kept in focus order (the last focused one last); the paint order is that list sorted
 * by priority, which is stable, so focus still decides within one priority.
 */
export interface StackItem {
  id: string;
  /** Windows with a higher priority stay above the others, whichever is focused. */
  priority: number;
  zIndex: number;
  /** Where the values start from again once `maxZIndex` is reached. */
  initialZIndex: number;
  maxZIndex?: number;
}

/** The items as they are painted, bottom to top. */
export function toStackOrder<T extends StackItem>(items: T[]): T[] {
  return [...items].sort((a, b) => a.priority - b.priority);
}

const cap = (item: StackItem) =>
  item.maxZIndex === undefined ? Infinity : Math.max(item.maxZIndex, item.initialZIndex);

/** Gives each item its z-index, keeping the ones that did not change (and the list, if none did). */
function withZIndexes<T extends StackItem>(items: T[], zIndexes: Map<string, number>): T[] {
  let changed = false;
  const next = items.map((item) => {
    const zIndex = zIndexes.get(item.id) ?? item.zIndex;
    if (zIndex === item.zIndex) {
      return item;
    }
    changed = true;
    return { ...item, zIndex };
  });
  return changed ? next : items;
}

/** Starts the values again from `initialZIndex`, in the same paint order. */
function renumber<T extends StackItem>(items: T[]): T[] {
  const zIndexes = new Map<string, number>();
  let top = -Infinity;

  for (const item of toStackOrder(items)) {
    // With more windows than values the ones on top share the cap: the page's order decides.
    const zIndex = Math.min(Math.max(top + 1, item.initialZIndex), cap(item));
    zIndexes.set(item.id, zIndex);
    top = Math.max(top, zIndex);
  }

  return withZIndexes(items, zIndexes);
}

/**
 * Raises only what has to be: the focused item above everything beneath it, and every item above
 * those with a lower priority. Two windows that were never focused may share a value, as they
 * do when they mount. When a value would pass its `maxZIndex`, all of them are renumbered.
 */
function settle<T extends StackItem>(items: T[], focusedId?: string): T[] {
  const zIndexes = new Map<string, number>();
  let top = -Infinity;
  let priority = -Infinity;

  for (const item of toStackOrder(items)) {
    const above = item.id === focusedId || item.priority !== priority || item.zIndex < top;
    const zIndex = Math.max(item.zIndex, above ? top + 1 : top);

    if (zIndex > cap(item)) {
      return renumber(items);
    }

    zIndexes.set(item.id, zIndex);
    top = zIndex;
    priority = item.priority;
  }

  return withZIndexes(items, zIndexes);
}

const without = <T extends StackItem>(items: T[], id: string) =>
  items.filter((item) => item.id !== id);

/** Focuses an item: the top of its own priority, under the higher ones. */
export function bringToFront<T extends StackItem>(items: T[], id: string): T[] {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) {
    return items;
  }

  const next = items[items.length - 1] === item ? items : [...without(items, id), item];
  return settle(next, id);
}

/** Moves an item under the others of its own priority. */
export function sendToBack<T extends StackItem>(items: T[], id: string): T[] {
  const item = items.find((candidate) => candidate.id === id);
  // Renumbered, because there may be no room left between `initialZIndex` and the lowest one.
  return item ? renumber([item, ...without(items, id)]) : items;
}

/** Changes an item where it is: a new priority is not a focus. */
export function updateInStack<T extends StackItem>(items: T[], id: string, patch: Partial<T>): T[] {
  return settle(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
}

/** Adds an item where its z-index already puts it among those of its priority, without focusing it. */
export function placeInStack<T extends StackItem>(items: T[], item: T): T[] {
  const index = items.findIndex(
    (other) => other.priority === item.priority && other.zIndex > item.zIndex
  );
  return settle(
    index < 0 ? [...items, item] : [...items.slice(0, index), item, ...items.slice(index)]
  );
}

export function removeFromStack<T extends StackItem>(items: T[], id: string): T[] {
  return items.some((item) => item.id === id) ? without(items, id) : items;
}
