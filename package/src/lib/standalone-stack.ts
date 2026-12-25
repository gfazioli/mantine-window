import {
  bringToFront,
  placeInStack,
  removeFromStack,
  updateInStack,
  type StackItem,
} from './stacking';

/**
 * The open windows that are in no `Window.Group`, for each scope: they do not know about each
 * other, so the page keeps one stack for those in the viewport and one for those in containers.
 */
type StandaloneScope = 'portal' | 'container';

interface StandaloneItem extends StackItem {
  onZIndexChange: (zIndex: number) => void;
}

const stacks: Record<StandaloneScope, StandaloneItem[]> = { portal: [], container: [] };

function commit(scope: StandaloneScope, next: StandaloneItem[]) {
  stacks[scope] = next;
  next.forEach((item) => item.onZIndexChange(item.zIndex));
}

/** Adds an open window, and returns the function that takes it out. */
export function addStandalone(scope: StandaloneScope, item: StandaloneItem): () => void {
  commit(scope, placeInStack(stacks[scope], item));
  return () => {
    stacks[scope] = removeFromStack(stacks[scope], item.id);
  };
}

/** A new priority is not a focus: the window keeps its place among those focused before and after. */
export function setStandalonePriority(scope: StandaloneScope, id: string, priority: number) {
  commit(scope, updateInStack(stacks[scope], id, { priority }));
}

export function focusStandalone(scope: StandaloneScope, id: string) {
  commit(scope, bringToFront(stacks[scope], id));
}

/** @internal: test-only, so a stack does not leak from a test into the next. */
export function __resetStandaloneStacks() {
  stacks.portal = [];
  stacks.container = [];
}
