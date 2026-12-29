import { useCallback, useEffect, useRef, useState, type RefCallback } from 'react';
import {
  computeKeyboardResize,
  getKeyboardResizeRange,
  getResizeAxes,
  type KeyboardResizeLimits,
  type ResizeDirection,
} from '../lib/keyboard-resize';
import {
  resolveSnap,
  type SnapContext,
  type WindowRect,
  type WindowSnapOptions,
} from '../lib/snap';
import { clampToArea } from '../lib/window-constraints';
import type { WindowActiveZone, WindowZone } from '../lib/zones';
import type { WindowBounds, WindowPosition, WindowSize } from '../Window';
import { useWindowConstraints } from './use-window-constraints';
import { useWindowDimensions } from './use-window-dimensions';
import { useWindowDrag } from './use-window-drag';
import { useWindowResize } from './use-window-resize';
import { useWindowZones } from './use-window-zones';

/** Where the element lives: `viewport` for a `position: fixed` element, `parent` for one absolutely positioned in its offset parent. */
export type DragResizeBoundary = 'viewport' | 'parent';

export interface UseDragResizeOptions {
  /** Controlled position. Accepts pixels (number), viewport units (`'10vw'`, `'5vh'`) or percentages of the boundary (`'50%'`). */
  position?: WindowPosition;

  /** Initial position (uncontrolled), in the same units as `position`. @default { x: 20, y: 100 } */
  defaultPosition?: WindowPosition;

  /** Controlled size, in the same units as `position`. */
  size?: WindowSize;

  /** Initial size (uncontrolled). @default { width: 400, height: 400 } */
  defaultSize?: WindowSize;

  /** Minimum width reachable by resizing. @default 250 */
  minWidth?: number | string;

  /** Maximum width reachable by resizing. No limit when not set. */
  maxWidth?: number | string;

  /** Minimum height reachable by resizing. @default 100 */
  minHeight?: number | string;

  /** Maximum height reachable by resizing. No limit when not set. */
  maxHeight?: number | string;

  /** Rectangle the element's position is kept in while dragging. Defaults to the whole boundary. */
  dragBounds?: WindowBounds;

  /** Whether the element is positioned in the viewport or in its offset parent. @default 'viewport' */
  boundary?: DragResizeBoundary;

  /** Restricts dragging to one axis. Programmatic moves are not restricted. */
  axis?: 'x' | 'y';

  /**
   * Keeps the element inside the boundary. When the boundary is measured and whenever it or the
   * element changes size (a rotated phone, a resized browser window or container, a collapsed
   * window opening), the element moves back inside it and shrinks to fit. A drag never leaves it,
   * even where `dragBounds` would allow, and a pointer resize stops at the viewport edge too.
   * `setPosition` / `setSize` are applied as given, until the next such size change fits them
   * too; `dragBounds` only limits the user's drag. `false` restores the 3.3 behavior.
   * @default true
   */
  keepInBounds?: boolean;

  /**
   * Makes the edges stick while dragging and resizing with the pointer: to the boundary and
   * `dragBounds`, to the rectangles of `snapTargets`, or to a grid. Holding Alt (Option)
   * suspends it. Keyboard resizing keeps its steps.
   * @default false
   */
  snap?: boolean | WindowSnapOptions;

  /** The other rectangles to stick to, in pixels of the boundary. Read once per gesture. */
  snapTargets?: () => WindowRect[];

  /**
   * Areas that resize the element when it is dropped with the pointer in them. `true` for the
   * halves (left and right edge), the quarters (corners) and the whole area (top edge), or a list
   * of your own. Render the preview from `activeZone`. Dragging the element out gives its earlier
   * size back. Holding Alt (Option) suspends them, and so does `axis`.
   * @default false
   */
  zones?: boolean | WindowZone[];

  /** Pixels added or removed by an arrow key on a keyboard resize handle. @default 10 */
  resizeStep?: number;

  /** Pixels added or removed by Shift + an arrow key on a keyboard resize handle. @default 50 */
  resizeShiftStep?: number;

  /** Called whenever the position changes, with pixel values. */
  onPositionChange?: (position: { x: number; y: number }) => void;

  /** Called whenever the size changes, with pixel values. */
  onSizeChange?: (size: { width: number; height: number }) => void;

  /** Called once when a drag gesture starts. */
  onDragStart?: () => void;

  /** Called once when a drag gesture ends. Always paired with a preceding `onDragStart`. */
  onDragEnd?: () => void;

  /** Called once when the element is dropped in a zone, after it has taken it and before `onDragEnd`. */
  onZoneDrop?: (zoneId: string) => void;

  /** Called once when a resize gesture starts. A key press on a keyboard handle is one gesture. */
  onResizeStart?: () => void;

  /** Called once when a resize gesture ends. Always paired with a preceding `onResizeStart`. */
  onResizeEnd?: () => void;
}

export interface DragResizeDragHandleProps {
  onMouseDown: (event: React.MouseEvent) => void;
  onTouchStart: (event: React.TouchEvent) => void;
}

export interface DragResizeHandleOptions {
  /** Makes this handle focusable and resizable with the keyboard, as a WAI-ARIA `separator`. Give it to one handle per element. */
  keyboard?: boolean;

  /** Accessible name of a keyboard handle. @default 'Resize' */
  label?: string;
}

export interface DragResizeHandleProps {
  onMouseDown: (event: React.MouseEvent) => void;
  onTouchStart: (event: React.TouchEvent) => void;
  'data-resize-handle': ResizeDirection;
  role?: 'separator';
  tabIndex?: number;
  'aria-label'?: string;
  'aria-orientation'?: 'horizontal' | 'vertical';
  'aria-valuenow'?: number;
  'aria-valuemin'?: number;
  'aria-valuemax'?: number;
  'aria-valuetext'?: string;
  onKeyDown?: (event: React.KeyboardEvent) => void;
}

export interface UseDragResizeReturnValue<T extends HTMLElement = HTMLDivElement> {
  /** Ref for the element that moves and resizes. */
  ref: RefCallback<T>;

  /** Current position in pixels. */
  position: { x: number; y: number };

  /** Current size in pixels. */
  size: { width: number; height: number };

  /** Moves the element. Not restricted by `axis` or `dragBounds`. */
  setPosition: (position: { x: number; y: number }) => void;

  /** Resizes the element. Not restricted by the min / max size. */
  setSize: (size: { width: number; height: number }) => void;

  /** `true` while a drag gesture is in progress. */
  isDragging: boolean;

  /** `true` while a pointer resize gesture is in progress. */
  isResizing: boolean;

  /** The zone the element would take if it were dropped now, in pixels: what to preview. `null` when there is none. */
  activeZone: WindowActiveZone | null;

  /** The rectangle of the element as rendered, in pixels of the boundary: what the `snapTargets` of another element need. */
  getRect: () => WindowRect;

  /** Size of the boundary (viewport or offset parent) in pixels; `0` until it has been measured. */
  boundarySize: { width: number; height: number };

  /** Props for the area that starts a drag. Presses on inputs, buttons, links and `data-no-window-drag` regions never start one. */
  getDragHandleProps: () => DragResizeDragHandleProps;

  /** Props for a resize handle on one edge or corner. */
  getResizeHandleProps: (
    direction: ResizeDirection,
    options?: DragResizeHandleOptions
  ) => DragResizeHandleProps;
}

const DEFAULT_POSITION: WindowPosition = { x: 20, y: 100 };
const DEFAULT_SIZE: WindowSize = { width: 400, height: 400 };

/**
 * After a tap, browsers emulate mousemove / mousedown / mouseup on the same spot. A mouse press
 * this soon after a touch ended, this close to where it ended, is one of those and must not start
 * a second gesture. A real mouse on a touch laptop presses elsewhere, or later.
 */
const EMULATED_MOUSE_WINDOW_MS = 800;
const EMULATED_MOUSE_DISTANCE_PX = 16;

/** How long a scroll goes on after the last event of the wheel that started it. */
const WHEEL_SCROLL_MS = 500;

/** The touch with this identifier in a touch list, if it is there. */
const findTouch = (list: TouchList, identifier: number) =>
  Array.from(list).find((touch) => touch.identifier === identifier);

/**
 * Makes any element draggable and resizable from any edge or corner, with the same
 * geometry engine as `Window`: units (px, vw, vh, %), min / max sizes, viewport or parent
 * boundary, drag bounds, an axis lock and keyboard resizing.
 */
export function useDragResize<T extends HTMLElement = HTMLDivElement>(
  options: UseDragResizeOptions = {}
): UseDragResizeReturnValue<T> {
  const {
    position: positionProp,
    defaultPosition = DEFAULT_POSITION,
    size: sizeProp,
    defaultSize = DEFAULT_SIZE,
    minWidth = 250,
    maxWidth,
    minHeight = 100,
    maxHeight,
    dragBounds,
    boundary = 'viewport',
    axis,
    keepInBounds = true,
    snap,
    snapTargets,
    zones,
    resizeStep = 10,
    resizeShiftStep = 50,
    onPositionChange,
    onSizeChange,
    onDragStart,
    onDragEnd,
    onZoneDrop,
    onResizeStart,
    onResizeEnd,
  } = options;

  const withinPortal = boundary === 'viewport';

  // ─── Element ────────────────────────────────────────────────────────

  // Kept both as state (so measuring re-runs when it mounts) and as a ref (read in handlers).
  const elementRef = useRef<T | null>(null);
  const [element, setElement] = useState<T | null>(null);
  const ref = useCallback((node: T | null) => {
    elementRef.current = node;
    setElement(node);
  }, []);

  // ─── Position and size, controlled or not ───────────────────────────

  const [internalPosition, setInternalPosition] = useState<WindowPosition>(defaultPosition);
  const [internalSize, setInternalSize] = useState<WindowSize>(defaultSize);
  const position = positionProp ?? internalPosition;
  const size = sizeProp ?? internalSize;

  const controlledRef = useRef({ position: false, size: false });
  controlledRef.current = { position: positionProp !== undefined, size: sizeProp !== undefined };

  // Callbacks are read from refs so inline arrows do not re-create the handlers.
  const callbacksRef = useRef({
    onPositionChange,
    onSizeChange,
    onDragStart,
    onDragEnd,
    onResizeStart,
    onResizeEnd,
  });
  callbacksRef.current = {
    onPositionChange,
    onSizeChange,
    onDragStart,
    onDragEnd,
    onResizeStart,
    onResizeEnd,
  };

  // Where the element was put last during the current gesture. While it sticks to something, or is
  // stopped by a limit, most moves put it there again: that is not a change.
  const gestureRect = useRef<WindowRect>({ x: 0, y: 0, width: 0, height: 0 });

  const setPosition = useCallback((next: { x: number; y: number }) => {
    gestureRect.current = { ...gestureRect.current, ...next };
    if (!controlledRef.current.position) {
      setInternalPosition(next);
    }
    callbacksRef.current.onPositionChange?.(next);
  }, []);

  const setSize = useCallback((next: { width: number; height: number }) => {
    gestureRect.current = { ...gestureRect.current, ...next };
    if (!controlledRef.current.size) {
      setInternalSize(next);
    }
    callbacksRef.current.onSizeChange?.(next);
  }, []);

  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);

  // ─── Boundary and conversions ───────────────────────────────────────

  const dimensions = useWindowDimensions({ withinPortal, element });

  const constraints = useWindowConstraints({
    position,
    size,
    minWidth,
    maxWidth,
    minHeight,
    maxHeight,
    dragBounds,
    withinPortal,
    keepInBounds,
    isMounted: dimensions.isMounted,
    viewportWidth: dimensions.viewportDimensions.width,
    viewportHeight: dimensions.viewportDimensions.height,
    containerWidth: dimensions.containerDimensions.width,
    containerHeight: dimensions.containerDimensions.height,
  });

  const boundarySize = withinPortal
    ? dimensions.viewportDimensions
    : dimensions.containerDimensions;

  const constraintsRef = useRef(constraints);
  constraintsRef.current = constraints;

  // A collapsed window is only as tall as its header, and an element driven by this hook may not
  // use `size` at all; `0` means not laid out, so its size is all there is to go by. Layout sizes,
  // not `getBoundingClientRect`, so a transformed ancestor does not skew them.
  const getRect = useCallback((): WindowRect => {
    const { positionPx: pos, sizePx: sz } = constraintsRef.current;
    const el = elementRef.current;
    return { ...pos, width: el?.offsetWidth || sz.width, height: el?.offsetHeight || sz.height };
  }, []);

  // The one place that turns the pointer's coordinates into the element's. At each move, not once
  // per gesture: the page or the container may scroll in the meantime.
  const toLocal = useCallback(
    (clientX: number, clientY: number) => {
      const parent = withinPortal ? null : elementRef.current?.offsetParent;
      if (!parent) {
        return { x: clientX, y: clientY };
      }
      // It is positioned from the padding edge of its parent, and scrolls with it.
      const rect = parent.getBoundingClientRect();
      return {
        x: clientX - rect.left - parent.clientLeft + parent.scrollLeft,
        y: clientY - rect.top - parent.clientTop + parent.scrollTop,
      };
    },
    [withinPortal]
  );

  // ─── Snapping and zones ─────────────────────────────────────────────

  const resolvedSnap = resolveSnap(snap);
  // Measured once per gesture, when it first moves: the others stay put while this one does.
  const targetsRef = useRef<WindowRect[] | null>(null);

  const getSnapContext = (): SnapContext | null =>
    resolvedSnap && {
      snap: resolvedSnap,
      area: boundarySize,
      dragBounds: constraints.dragBoundsPx,
      targets: (targetsRef.current ??= (resolvedSnap.windows && snapTargets?.()) || []),
    };

  const { activeZone, startZones, moveZones, endZones, takeRestoreSize, forgetZoned, fitZoned } =
    useWindowZones({
      // A zone changes both coordinates, which a locked axis does not allow.
      zones: (!axis && zones) || null,
      area: boundarySize,
    });

  // ─── Pointer gestures ───────────────────────────────────────────────

  // Where the pointer moved last in this gesture, for what happens while it is still: a modifier
  // is pressed, something scrolls.
  const lastMoveRef = useRef<{ clientX: number; clientY: number; free: boolean } | null>(null);

  const startGesture = () => {
    lastMoveRef.current = null;
    gestureRect.current = { ...constraints.positionPx, ...constraints.sizePx };
    targetsRef.current = null;
  };

  const gestureSetters = {
    setPosition: (next: { x: number; y: number }) => {
      if (next.x !== gestureRect.current.x || next.y !== gestureRect.current.y) {
        setPosition(next);
      }
    },
    setSize: (next: { width: number; height: number }) => {
      if (next.width !== gestureRect.current.width || next.height !== gestureRect.current.height) {
        forgetZoned();
        setSize(next);
      }
    },
  };

  const drag = useWindowDrag({
    positionPx: constraints.positionPx,
    sizePx: constraints.sizePx,
    dragBoundsPx: constraints.dragBoundsPx,
    withinPortal,
    viewportWidth: dimensions.viewportDimensions.width,
    viewportHeight: dimensions.viewportDimensions.height,
    containerWidth: dimensions.containerDimensions.width,
    containerHeight: dimensions.containerDimensions.height,
    axis,
    keepInBounds,
    getRect,
    toLocal,
    waitsForSlop: Boolean(snap || zones),
    getSnapContext,
    takeRestoreSize,
    ...gestureSetters,
    onDragStart: (x, y) => {
      startGesture();
      startZones(x, y);
      setIsDragging(true);
      callbacksRef.current.onDragStart?.();
    },
    onDragMove: moveZones,
    onDragEnd: () => {
      setIsDragging(false);
      callbacksRef.current.onDragEnd?.();
    },
  });

  const resize = useWindowResize({
    positionPx: constraints.positionPx,
    sizePx: constraints.sizePx,
    constraintsPx: constraints.constraintsPx,
    toLocal,
    getSnapContext,
    ...gestureSetters,
    onResizeStart: () => {
      startGesture();
      setIsResizing(true);
      callbacksRef.current.onResizeStart?.();
    },
    onResizeEnd: () => {
      setIsResizing(false);
      callbacksRef.current.onResizeEnd?.();
    },
  });

  // Refs so the document listeners below are registered once and still call the latest handlers.
  const dragRef = useRef(drag);
  dragRef.current = drag;

  const resizeRef = useRef(resize);
  resizeRef.current = resize;

  // `dropped`: the user let go. A touch the system took over ends the drag where it is.
  const endDragRef = useRef<(dropped: boolean) => void>(() => {});
  endDragRef.current = (dropped) => {
    if (drag.isDragging.current) {
      const zone = endZones(dropped, drag.gestureSize.current);
      if (zone) {
        setPosition({ x: zone.x, y: zone.y });
        setSize({ width: zone.width, height: zone.height });
        onZoneDrop?.(zone.id);
      }
    }
    drag.handleDragEnd();
  };

  // When and where the last touch ended anywhere on the page: see EMULATED_MOUSE_WINDOW_MS.
  const lastTouchEndRef = useRef({ time: -Infinity, x: 0, y: 0 });

  // The finger the current gesture follows, or `null` when there is none or it is a mouse one.
  // A gesture hook clears its touchId when its gesture ends.
  const activeTouchId = useCallback(
    () => dragRef.current.touchId.current ?? resizeRef.current.touchId.current,
    []
  );

  useEffect(() => {
    const endGestures = (dropped: boolean) => {
      if (dragRef.current.isDragging.current || resizeRef.current.isResizing.current) {
        endDragRef.current(dropped);
        resizeRef.current.handleResizeEnd();
        document.body.style.userSelect = '';
        document.body.style.cursor = '';
      }
    };

    let wheelTime = -Infinity;
    let lastScroll = { left: 0, top: 0 };
    const readParentScroll = () => {
      const parent = withinPortal ? null : elementRef.current?.offsetParent;
      return {
        left: parent && 'scrollLeft' in parent ? (parent as HTMLElement).scrollLeft : 0,
        top: parent && 'scrollTop' in parent ? (parent as HTMLElement).scrollTop : 0,
      };
    };
    const handleWheel = () => {
      wheelTime = Date.now();
    };

    const moveGesture = (clientX: number, clientY: number, free: boolean) => {
      if (!lastMoveRef.current) {
        lastScroll = readParentScroll();
      }
      dragRef.current.handleDragMove(clientX, clientY, free);

      if (resizeRef.current.isResizing.current) {
        resizeRef.current.handleResize(clientX, clientY, free);
      }

      lastMoveRef.current = { clientX, clientY, free };
    };

    // Alt pressed or released with the pointer still counts at once, not from the next move.
    const handleAlt = (e: KeyboardEvent) => {
      const isActive = dragRef.current.isDragging.current || resizeRef.current.isResizing.current;
      if (e.key === 'Alt' && isActive && lastMoveRef.current) {
        // On Windows it would also open the browser's menu.
        e.preventDefault();
        moveGesture(lastMoveRef.current.clientX, lastMoveRef.current.clientY, e.type === 'keydown');
      }
    };

    // Scrolled with the wheel, the pointer is over another point of the container and the element
    // goes with it, at once. Only then: an element that makes its container scroll leaves less to
    // scroll as it moves back, and following that scroll would move it again, on and on. For that
    // case the grab absorbs the scroll delta instead, so the next move does not jump by it.
    const handleScroll = () => {
      const isActive = dragRef.current.isDragging.current || resizeRef.current.isResizing.current;
      const scroll = readParentScroll();
      if (isActive && lastMoveRef.current && Date.now() - wheelTime < WHEEL_SCROLL_MS) {
        const { clientX, clientY, free } = lastMoveRef.current;
        moveGesture(clientX, clientY, free);
      } else if (dragRef.current.isDragging.current) {
        const dx = scroll.left - lastScroll.left;
        const dy = scroll.top - lastScroll.top;
        if (dx !== 0 || dy !== 0) {
          dragRef.current.shiftGrab(dx, dy);
        }
      }
      lastScroll = scroll;
    };

    const handleMouseMove = (e: MouseEvent) => {
      // A touch gesture follows its finger only, never the mouse events emulated from it.
      if (activeTouchId() !== null) {
        return;
      }

      moveGesture(e.clientX, e.clientY, e.altKey);
    };

    const handleMouseUp = () => {
      if (activeTouchId() === null) {
        endGestures(true);
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      // A touch gesture whose end never arrived (its target left the DOM, the system took the
      // touch over) is over once its finger is no longer on the screen.
      const id = activeTouchId();
      if (id !== null && !findTouch(e.touches, id)) {
        endGestures(false);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      const id = activeTouchId();
      if (id === null) {
        return;
      }

      e.preventDefault();

      // Only the finger that started the gesture moves it: another one, on another window or
      // anywhere else, is not this gesture's business.
      const touch = findTouch(e.changedTouches, id);
      if (!touch) {
        return;
      }

      moveGesture(touch.clientX, touch.clientY, e.altKey);
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const ended = e.changedTouches[0];
      if (ended) {
        lastTouchEndRef.current = { time: Date.now(), x: ended.clientX, y: ended.clientY };
      }

      const id = activeTouchId();
      if (id !== null && findTouch(e.changedTouches, id)) {
        endGestures(e.type === 'touchend');
      }
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('keydown', handleAlt);
    document.addEventListener('keyup', handleAlt);
    document.addEventListener('wheel', handleWheel, { capture: true, passive: true });
    // Captured, because a scroll does not bubble from the container.
    document.addEventListener('scroll', handleScroll, true);
    document.addEventListener('touchstart', handleTouchStart, { capture: true, passive: true });
    document.addEventListener('touchmove', handleTouchMove, { passive: false });
    document.addEventListener('touchend', handleTouchEnd);
    document.addEventListener('touchcancel', handleTouchEnd);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('keydown', handleAlt);
      document.removeEventListener('keyup', handleAlt);
      document.removeEventListener('wheel', handleWheel, true);
      document.removeEventListener('scroll', handleScroll, true);
      document.removeEventListener('touchstart', handleTouchStart, { capture: true });
      document.removeEventListener('touchmove', handleTouchMove, {
        passive: false,
      } as EventListenerOptions);
      document.removeEventListener('touchend', handleTouchEnd);
      document.removeEventListener('touchcancel', handleTouchEnd);
      // Unmounting mid-gesture must still close it: a consumer that paused an expensive
      // child on onDragStart, or opened an undo entry, would otherwise never be told the
      // gesture is over. Both helpers no-op when their own gesture was not active.
      dragRef.current.handleDragEnd();
      resizeRef.current.handleResizeEnd();
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, [activeTouchId]);

  // ─── Keep in bounds ─────────────────────────────────────────────────

  const fitRef = useRef(() => {});
  fitRef.current = () => {
    if (!keepInBounds || boundarySize.width <= 0 || boundarySize.height <= 0) {
      return;
    }

    const { positionPx: pos, sizePx: sz } = constraints;

    // What must fit is the rendered box: a collapsed window keeps its expanded height for when it
    // opens again.
    const { width: renderedWidth, height: renderedHeight } = getRect();

    // Only what overflows as rendered shrinks. The boundary wins over the min size here, as it
    // does for keyboard resizing.
    const width = renderedWidth > boundarySize.width ? boundarySize.width : sz.width;
    const height = renderedHeight > boundarySize.height ? boundarySize.height : sz.height;

    // The boundary only, not `dragBounds`: those limit the user's drag, while this runs after
    // programmatic moves too, and must not pull a snapped or tiled window off its layout.
    const next = {
      x: clampToArea(pos.x, boundarySize.width, Math.min(renderedWidth, boundarySize.width)),
      y: clampToArea(pos.y, boundarySize.height, Math.min(renderedHeight, boundarySize.height)),
    };

    if (width !== sz.width || height !== sz.height) {
      fitZoned(sz, { width, height });
      setSize({ width, height });
    }
    if (next.x !== pos.x || next.y !== pos.y) {
      setPosition(next);
    }
  };

  // When the boundary is measured and whenever it changes size.
  useEffect(() => {
    fitRef.current();
  }, [keepInBounds, boundarySize.width, boundarySize.height]);

  // And when the element itself changes size: a collapsed window that opens again.
  useEffect(() => {
    if (!element || !keepInBounds || typeof ResizeObserver === 'undefined') {
      return undefined;
    }

    const observer = new ResizeObserver(() => fitRef.current());
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, keepInBounds]);

  // ─── Prop getters ───────────────────────────────────────────────────

  const isEmulatedMouse = (event: React.MouseEvent) => {
    // Chromium says so outright; elsewhere, an emulated press lands where a touch just ended.
    const { sourceCapabilities: capabilities } = event.nativeEvent as MouseEvent & {
      sourceCapabilities?: { firesTouchEvents?: boolean };
    };
    if (typeof capabilities?.firesTouchEvents === 'boolean') {
      return capabilities.firesTouchEvents;
    }

    const last = lastTouchEndRef.current;
    return (
      Date.now() - last.time < EMULATED_MOUSE_WINDOW_MS &&
      Math.abs(event.clientX - last.x) <= EMULATED_MOUSE_DISTANCE_PX &&
      Math.abs(event.clientY - last.y) <= EMULATED_MOUSE_DISTANCE_PX
    );
  };

  // A press starts a gesture unless it is a mouse press emulated from a tap, or a second finger
  // landing while a touch gesture runs: that one must not take the gesture over, nor open another.
  const guardPress = (handlers: DragResizeDragHandleProps): DragResizeDragHandleProps => ({
    onMouseDown: (event) => {
      if (!isEmulatedMouse(event)) {
        handlers.onMouseDown(event);
      }
    },
    onTouchStart: (event) => {
      if (activeTouchId() === null) {
        handlers.onTouchStart(event);
      }
    },
  });

  const getDragHandleProps = (): DragResizeDragHandleProps =>
    guardPress({ onMouseDown: drag.handleMouseDownDrag, onTouchStart: drag.handleTouchStartDrag });

  const { positionPx, sizePx, constraintsPx } = constraints;

  const getResizeHandleProps = (
    direction: ResizeDirection,
    handleOptions: DragResizeHandleOptions = {}
  ): DragResizeHandleProps => {
    const pointerProps: DragResizeHandleProps = {
      ...guardPress(resize.resizeHandlers[direction]),
      'data-resize-handle': direction,
    };

    if (!handleOptions.keyboard) {
      return pointerProps;
    }

    const geometry = { ...positionPx, ...sizePx };
    // On the keyboard the boundary is the hard limit, in the viewport too: a pointer cannot
    // drag an edge off-screen either, and a keyboard user would lose sight of it.
    const limits: KeyboardResizeLimits = {
      minWidth: constraintsPx.minWidth,
      maxWidth: constraintsPx.maxWidth,
      minHeight: constraintsPx.minHeight,
      maxHeight: constraintsPx.maxHeight,
      areaWidth: boundarySize.width,
      areaHeight: boundarySize.height,
    };

    const axes = getResizeAxes(direction);
    const range = getKeyboardResizeRange(direction, geometry, limits);
    // A separator has one value: the width for a vertical edge or a corner, the height for a horizontal edge.
    const current = axes.width ? sizePx.width : sizePx.height;
    const valueRange = (axes.width ? range.width : range.height)!;

    return {
      ...pointerProps,
      role: 'separator',
      tabIndex: 0,
      'aria-label': handleOptions.label ?? 'Resize',
      'aria-orientation': axes.width ? 'vertical' : 'horizontal',
      'aria-valuenow': Math.round(current),
      'aria-valuemin': Math.round(Math.min(valueRange.min, current)),
      'aria-valuemax': Number.isFinite(valueRange.max)
        ? Math.round(Math.max(valueRange.max, current))
        : undefined,
      'aria-valuetext':
        axes.width && axes.height
          ? `${Math.round(sizePx.width)} × ${Math.round(sizePx.height)}`
          : undefined,
      onKeyDown: (event: React.KeyboardEvent) => {
        const next = computeKeyboardResize(
          direction,
          event.key,
          event.shiftKey ? resizeShiftStep : resizeStep,
          geometry,
          limits
        );

        if (!next) {
          return;
        }

        // The key is ours even at a limit: it must not scroll the page instead.
        event.preventDefault();

        if (next.width === geometry.width && next.height === geometry.height) {
          return;
        }

        callbacksRef.current.onResizeStart?.();
        forgetZoned();
        setSize({ width: next.width, height: next.height });
        if (next.x !== geometry.x || next.y !== geometry.y) {
          setPosition({ x: next.x, y: next.y });
        }
        callbacksRef.current.onResizeEnd?.();
      },
    };
  };

  return {
    ref,
    position: positionPx,
    size: sizePx,
    setPosition,
    setSize,
    isDragging,
    isResizing,
    activeZone,
    getRect,
    boundarySize,
    getDragHandleProps,
    getResizeHandleProps,
  };
}
