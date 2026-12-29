import { useCallback, useRef } from 'react';
import { snapPosition, type SnapContext, type WindowRect } from '../lib/snap';
import { applyDragBounds, type DragConstraints } from '../lib/window-constraints';
import { DRAG_SLOP } from './use-window-zones';

/**
 * Selector matching interactive / focusable elements that must keep their native
 * pointer behavior (focus, text selection, value editing). When a drag starts on
 * one of these, the window must NOT initiate a drag nor call `preventDefault()` —
 * otherwise the browser never moves focus to the element (e.g. the search input of
 * a `searchable` Select rendered inside the window). Consumers can also opt a custom
 * region out of dragging with `data-no-window-drag`.
 */
const INTERACTIVE_TARGET_SELECTOR = [
  'input',
  'textarea',
  'select',
  'button',
  'a[href]',
  'label',
  // Any editable variant ("" / "true" / "plaintext-only" / bare attribute), but not "false".
  '[contenteditable]:not([contenteditable="false"])',
  'audio[controls]',
  'video[controls]',
  // ARIA interactive roles (e.g. combobox/menu options rendered inside the window
  // when their dropdown uses withinPortal={false}).
  '[role="option"]',
  '[role="menuitem"]',
  '[role="listbox"]',
  '[role="menu"]',
  // Consumer opt-out for custom interactive regions.
  '[data-no-window-drag]',
].join(', ');

/** Whether a pointer/touch event started on an element that should keep native focus behavior. */
function isInteractiveTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el?.closest?.(INTERACTIVE_TARGET_SELECTOR);
}

const SCROLLABLE_OVERFLOW = /(auto|scroll|overlay)/;

/**
 * Whether a touch started inside content that can scroll, between the target and the drag
 * handle. A finger has no wheel: on such content the swipe must scroll it, not move the window.
 */
function isInScrollableContent(target: EventTarget | null, handle: EventTarget | null): boolean {
  let el = target instanceof Element ? target : null;

  while (el && el !== handle) {
    if (el instanceof HTMLElement) {
      const style = window.getComputedStyle(el);
      if (
        (SCROLLABLE_OVERFLOW.test(style.overflowY) && el.scrollHeight > el.clientHeight) ||
        (SCROLLABLE_OVERFLOW.test(style.overflowX) && el.scrollWidth > el.clientWidth)
      ) {
        return true;
      }
    }
    el = el.parentElement;
  }

  return false;
}

export interface UseWindowDragOptions {
  positionPx: { x: number; y: number };
  sizePx: { width: number; height: number };
  dragBoundsPx: { minX?: number; maxX?: number; minY?: number; maxY?: number } | null;
  withinPortal: boolean;
  viewportWidth: number;
  viewportHeight: number;
  containerWidth: number;
  containerHeight: number;
  /** Restricts the user's drag to one axis; the other keeps its value from the gesture start. */
  axis?: 'x' | 'y';
  /** Keeps the element inside the boundary even where `dragBounds` would let it out. */
  keepInBounds?: boolean;
  /** The dragged element as rendered, measured once per gesture for the bounds. */
  getRect: () => WindowRect;
  /** From the pointer's coordinates to those of `positionPx`. */
  toLocal: (clientX: number, clientY: number) => { x: number; y: number };
  /** Snaps or has zones: a click whose pointer slips must not move it off the place it took. */
  waitsForSlop: boolean;
  /** What the element sticks to while it is dragged, or `null`. */
  getSnapContext: () => SnapContext | null;
  /** The size to give back to an element dragged out of the zone it was dropped in, or `null`. */
  takeRestoreSize: (size: { width: number; height: number }) => {
    width: number;
    height: number;
  } | null;
  setPosition: (position: { x: number; y: number }) => void;
  setSize: (size: { width: number; height: number }) => void;
  onDragStart?: (x: number, y: number) => void;
  /** Called on each move, once the pointer has travelled far enough to mean it. */
  onDragMove?: (x: number, y: number, free: boolean) => void;
  onDragEnd?: () => void;
}

export function useWindowDrag(options: UseWindowDragOptions) {
  const {
    positionPx,
    sizePx,
    dragBoundsPx,
    withinPortal,
    viewportWidth,
    viewportHeight,
    containerWidth,
    containerHeight,
    axis,
    keepInBounds = false,
    getRect,
    toLocal,
    waitsForSlop,
    getSnapContext,
    takeRestoreSize,
    setPosition,
    setSize,
    onDragStart,
    onDragMove,
    onDragEnd,
  } = options;

  const isDragging = useRef(false);
  // The finger a touch drag follows; `null` for a mouse drag.
  const touchId = useRef<number | null>(null);
  const dragStart = useRef({ x: 0, y: 0 });
  // Where the element was when the gesture started: the locked axis of `axis` stays there.
  const dragOrigin = useRef({ x: 0, y: 0 });
  // The element's rendered size for this gesture, which is what has to stay inside the bounds.
  const dragSize = useRef({ width: 0, height: 0 });
  // Whether the pointer has travelled past DRAG_SLOP since it pressed, and where that was: on the
  // screen, as a page that scrolls under it is not a drag.
  const travelled = useRef(false);
  const pressedAt = useRef({ clientX: 0, clientY: 0 });
  // The element's size for this gesture: a drag out of a zone gives the earlier one back.
  const gestureSize = useRef({ width: 0, height: 0 });

  // Kept in refs so a consumer passing an inline arrow does not re-create the
  // memoized pointer handlers on every render.
  const onDragStartRef = useRef(onDragStart);
  onDragStartRef.current = onDragStart;
  const onDragEndRef = useRef(onDragEnd);
  onDragEndRef.current = onDragEnd;

  const applyBounds = useCallback(
    (newX: number, newY: number): { x: number; y: number } => {
      const constraints: DragConstraints = {
        dragBounds: dragBoundsPx,
        withinPortal,
        windowWidth: dragSize.current.width,
        windowHeight: dragSize.current.height,
        viewportWidth,
        viewportHeight,
        containerWidth,
        containerHeight,
        keepInBounds,
      };

      return applyDragBounds(newX, newY, constraints);
    },
    [
      dragBoundsPx,
      withinPortal,
      viewportWidth,
      viewportHeight,
      containerWidth,
      containerHeight,
      keepInBounds,
    ]
  );

  const beginDrag = useCallback(
    (clientX: number, clientY: number, touch: number | null) => {
      isDragging.current = true;
      touchId.current = touch;
      const { x, y } = toLocal(clientX, clientY);
      dragStart.current = { x: x - positionPx.x, y: y - positionPx.y };
      dragOrigin.current = { x: positionPx.x, y: positionPx.y };
      travelled.current = false;
      pressedAt.current = { clientX, clientY };
      gestureSize.current = sizePx;
      dragSize.current = getRect();
      document.body.style.userSelect = 'none';
      onDragStartRef.current?.(x, y);
    },
    [positionPx, sizePx, getRect, toLocal]
  );

  const handleMouseDownDrag = useCallback(
    (e: React.MouseEvent) => {
      if ((e.target as HTMLElement).closest('[data-resize-handle]')) {
        return;
      }

      // Don't hijack interactive elements (inputs, buttons, links, …): calling
      // preventDefault() here would stop the browser from focusing them.
      if (isInteractiveTarget(e.target)) {
        return;
      }

      e.preventDefault();
      // Only past the bail-outs above: a mousedown on a resize handle or on an interactive
      // child is not a drag, and must not open a gesture that never closes.
      beginDrag(e.clientX, e.clientY, null);
    },
    [beginDrag]
  );

  const handleTouchStartDrag = useCallback(
    (e: React.TouchEvent) => {
      if ((e.target as HTMLElement).closest('[data-resize-handle]')) {
        return;
      }

      if (isInteractiveTarget(e.target) || isInScrollableContent(e.target, e.currentTarget)) {
        return;
      }

      // The finger that just landed, not `touches[0]`: with a finger already on another
      // window, that one is first in the list and this window would follow it.
      const touch = e.changedTouches[0];
      // No preventDefault(): React registers touchstart as a passive listener, so it would be
      // ignored and only log an error. The header's `touch-action: none` and the document's
      // non-passive touchmove listener are what keep the page from scrolling.
      beginDrag(touch.clientX, touch.clientY, touch.identifier);
    },
    [beginDrag]
  );

  /** Dragged out of a zone, the element takes its earlier size back, still under the pointer. */
  const restoreSize = () => {
    const size = takeRestoreSize(gestureSize.current);
    if (!size) {
      return;
    }

    const zoned = gestureSize.current;
    const grab = dragStart.current;
    // As far along the title bar as it was pressed; and as far down, unless that is now outside.
    dragStart.current = {
      x: (grab.x * size.width) / zoned.width,
      y: grab.y <= size.height ? grab.y : (grab.y * size.height) / zoned.height,
    };

    // A collapsed element is as tall as its header, whatever its size.
    const collapsed = dragSize.current.height < zoned.height - 1;
    dragSize.current = {
      width: size.width,
      height: collapsed ? dragSize.current.height : size.height,
    };
    gestureSize.current = size;
    setSize(size);
  };

  /** `free`: the modifier is held, so the element sticks to nothing. */
  const handleDragMove = (clientX: number, clientY: number, free = false) => {
    if (!isDragging.current) {
      return;
    }

    if (!travelled.current) {
      const travelX = clientX - pressedAt.current.clientX;
      const travelY = clientY - pressedAt.current.clientY;
      travelled.current = Math.hypot(travelX, travelY) >= DRAG_SLOP;
      if (travelled.current) {
        restoreSize();
      } else if (waitsForSlop) {
        return;
      }
    }

    const pointer = toLocal(clientX, clientY);
    let next = applyBounds(pointer.x - dragStart.current.x, pointer.y - dragStart.current.y);

    const snapContext = free ? null : getSnapContext();
    if (snapContext) {
      const { width, height } = dragSize.current;
      next = snapPosition({ ...next, width, height }, snapContext, ({ x, y }) => applyBounds(x, y));
    }

    setPosition({
      x: axis === 'y' ? dragOrigin.current.x : next.x,
      y: axis === 'x' ? dragOrigin.current.y : next.y,
    });

    if (travelled.current) {
      onDragMove?.(pointer.x, pointer.y, free);
    }
  };

  const handleDragEnd = useCallback(() => {
    // The global mouseup/touchend listener calls this whenever EITHER gesture is
    // active, so a plain resize would otherwise emit an unpaired onDragEnd.
    const wasDragging = isDragging.current;
    isDragging.current = false;
    touchId.current = null;
    if (wasDragging) {
      onDragEndRef.current?.();
    }
  }, []);

  /** Absorbs a scroll that was not of the wheel into the grab, so the next move does not jump. */
  const shiftGrab = (dx: number, dy: number) => {
    dragStart.current = {
      x: dragStart.current.x + dx,
      y: dragStart.current.y + dy,
    };
  };

  return {
    isDragging,
    touchId,
    gestureSize,
    handleMouseDownDrag,
    handleTouchStartDrag,
    handleDragMove,
    handleDragEnd,
    shiftGrab,
  };
}
