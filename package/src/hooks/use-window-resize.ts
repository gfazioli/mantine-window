import { useCallback, useMemo, useRef } from 'react';
import type { ResizeDirection } from '../lib/keyboard-resize';
import { snapResizeDelta, type SnapContext } from '../lib/snap';
import { clampHeight, clampWidth, type SizeConstraints } from '../lib/window-constraints';

export type { ResizeDirection };

const CURSOR_MAP: Record<ResizeDirection, string> = {
  topLeft: 'nwse-resize',
  top: 'ns-resize',
  topRight: 'nesw-resize',
  right: 'ew-resize',
  bottomRight: 'nwse-resize',
  bottom: 'ns-resize',
  bottomLeft: 'nesw-resize',
  left: 'ew-resize',
};

export interface ResizeHandlers {
  onMouseDown: (e: React.MouseEvent) => void;
  onTouchStart: (e: React.TouchEvent) => void;
}

export interface UseWindowResizeOptions {
  positionPx: { x: number; y: number };
  sizePx: { width: number; height: number };
  constraintsPx: SizeConstraints;
  /** From the pointer's coordinates to those of `positionPx`. */
  toLocal: (clientX: number, clientY: number) => { x: number; y: number };
  /** What the moved edges stick to, or `null`. */
  getSnapContext: () => SnapContext | null;
  setPosition: (position: { x: number; y: number }) => void;
  setSize: (size: { width: number; height: number }) => void;
  onResizeStart?: () => void;
  onResizeEnd?: () => void;
}

export function useWindowResize(options: UseWindowResizeOptions) {
  const {
    positionPx,
    sizePx,
    constraintsPx,
    toLocal,
    getSnapContext,
    setPosition,
    setSize,
    onResizeStart,
    onResizeEnd,
  } = options;

  // Kept in refs so an inline arrow from the consumer does not re-create the
  // memoized handler map on every render.
  const onResizeStartRef = useRef(onResizeStart);
  onResizeStartRef.current = onResizeStart;
  const onResizeEndRef = useRef(onResizeEnd);
  onResizeEndRef.current = onResizeEnd;

  const isResizing = useRef(false);
  // The finger a touch resize follows; `null` for a mouse resize.
  const touchId = useRef<number | null>(null);
  const resizeDirection = useRef<ResizeDirection | ''>('');
  const resizeStart = useRef({ x: 0, y: 0, width: 0, height: 0, posX: 0, posY: 0 });

  const handleResize = useCallback(
    /** `free`: the modifier is held, so the edges stick to nothing. */
    (clientX: number, clientY: number, free = false) => {
      const pointer = toLocal(clientX, clientY);
      let deltaX = pointer.x - resizeStart.current.x;
      let deltaY = pointer.y - resizeStart.current.y;

      const snapContext = free ? null : getSnapContext();
      if (snapContext && resizeDirection.current) {
        const { posX: x, posY: y, width, height } = resizeStart.current;
        const start = { x, y, width, height };
        const delta = { x: deltaX, y: deltaY };
        ({ x: deltaX, y: deltaY } = snapResizeDelta(
          resizeDirection.current,
          start,
          delta,
          snapContext
        ));
      }

      let newWidth = sizePx.width;
      let newHeight = sizePx.height;
      let newX = resizeStart.current.posX;
      let newY = resizeStart.current.posY;

      const containerMaxWidth = constraintsPx.containerMaxWidth;
      const containerMaxHeight = constraintsPx.containerMaxHeight;

      switch (resizeDirection.current) {
        case 'topLeft':
          newWidth = clampWidth(resizeStart.current.width - deltaX, constraintsPx);
          newHeight = clampHeight(resizeStart.current.height - deltaY, constraintsPx);
          newX = resizeStart.current.posX + (resizeStart.current.width - newWidth);
          newY = resizeStart.current.posY + (resizeStart.current.height - newHeight);
          if (containerMaxWidth !== Infinity && newX < 0) {
            const adjustedWidth = newWidth + newX;
            newWidth = clampWidth(adjustedWidth, constraintsPx);
            newX = 0;
          }
          if (containerMaxHeight !== Infinity && newY < 0) {
            const adjustedHeight = newHeight + newY;
            newHeight = clampHeight(adjustedHeight, constraintsPx);
            newY = 0;
          }
          break;

        case 'top':
          newHeight = clampHeight(resizeStart.current.height - deltaY, constraintsPx);
          newY = resizeStart.current.posY + (resizeStart.current.height - newHeight);
          if (containerMaxHeight !== Infinity && newY < 0) {
            const adjustedHeight = newHeight + newY;
            newHeight = clampHeight(adjustedHeight, constraintsPx);
            newY = 0;
          }
          break;

        case 'topRight':
          newWidth = clampWidth(resizeStart.current.width + deltaX, constraintsPx);
          if (containerMaxWidth !== Infinity && newX + newWidth > containerMaxWidth) {
            newWidth = containerMaxWidth - newX;
          }
          newHeight = clampHeight(resizeStart.current.height - deltaY, constraintsPx);
          newY = resizeStart.current.posY + (resizeStart.current.height - newHeight);
          if (containerMaxHeight !== Infinity && newY < 0) {
            const adjustedHeight = newHeight + newY;
            newHeight = clampHeight(adjustedHeight, constraintsPx);
            newY = 0;
          }
          break;

        case 'right':
          newWidth = clampWidth(resizeStart.current.width + deltaX, constraintsPx);
          if (containerMaxWidth !== Infinity && newX + newWidth > containerMaxWidth) {
            newWidth = containerMaxWidth - newX;
          }
          break;

        case 'bottomRight':
          newWidth = clampWidth(resizeStart.current.width + deltaX, constraintsPx);
          if (containerMaxWidth !== Infinity && newX + newWidth > containerMaxWidth) {
            newWidth = containerMaxWidth - newX;
          }
          newHeight = clampHeight(resizeStart.current.height + deltaY, constraintsPx);
          if (containerMaxHeight !== Infinity && newY + newHeight > containerMaxHeight) {
            newHeight = containerMaxHeight - newY;
          }
          break;

        case 'bottom':
          newHeight = clampHeight(resizeStart.current.height + deltaY, constraintsPx);
          if (containerMaxHeight !== Infinity && newY + newHeight > containerMaxHeight) {
            newHeight = containerMaxHeight - newY;
          }
          break;

        case 'bottomLeft':
          newWidth = clampWidth(resizeStart.current.width - deltaX, constraintsPx);
          newHeight = clampHeight(resizeStart.current.height + deltaY, constraintsPx);
          if (containerMaxHeight !== Infinity && newY + newHeight > containerMaxHeight) {
            newHeight = containerMaxHeight - newY;
          }
          newX = resizeStart.current.posX + (resizeStart.current.width - newWidth);
          if (containerMaxWidth !== Infinity && newX < 0) {
            const adjustedWidth = newWidth + newX;
            newWidth = clampWidth(adjustedWidth, constraintsPx);
            newX = 0;
          }
          break;

        case 'left':
          newWidth = clampWidth(resizeStart.current.width - deltaX, constraintsPx);
          newX = resizeStart.current.posX + (resizeStart.current.width - newWidth);
          if (containerMaxWidth !== Infinity && newX < 0) {
            const adjustedWidth = newWidth + newX;
            newWidth = clampWidth(adjustedWidth, constraintsPx);
            newX = 0;
          }
          break;
      }

      setSize({ width: newWidth, height: newHeight });
      setPosition({ x: newX, y: newY });
    },
    [sizePx, constraintsPx, toLocal, getSnapContext, setSize, setPosition]
  );

  const createResizeHandlers = useCallback(
    (direction: ResizeDirection): ResizeHandlers => {
      const onMouseDown = (e: React.MouseEvent) => {
        isResizing.current = true;
        touchId.current = null;
        resizeDirection.current = direction;
        resizeStart.current = {
          ...toLocal(e.clientX, e.clientY),
          width: sizePx.width,
          height: sizePx.height,
          posX: positionPx.x,
          posY: positionPx.y,
        };
        document.body.style.cursor = CURSOR_MAP[direction];
        document.body.style.userSelect = 'none';
        e.preventDefault();
        e.stopPropagation();
        onResizeStartRef.current?.();
      };

      const onTouchStart = (e: React.TouchEvent) => {
        // The finger that just landed, not `touches[0]`, which may be on another window.
        const touch = e.changedTouches[0];
        isResizing.current = true;
        touchId.current = touch.identifier;
        resizeDirection.current = direction;
        resizeStart.current = {
          ...toLocal(touch.clientX, touch.clientY),
          width: sizePx.width,
          height: sizePx.height,
          posX: positionPx.x,
          posY: positionPx.y,
        };
        document.body.style.userSelect = 'none';
        e.stopPropagation();
        onResizeStartRef.current?.();
      };

      return { onMouseDown, onTouchStart };
    },
    [sizePx, positionPx, toLocal]
  );

  const resizeHandlers = useMemo(
    () => ({
      topLeft: createResizeHandlers('topLeft'),
      top: createResizeHandlers('top'),
      topRight: createResizeHandlers('topRight'),
      right: createResizeHandlers('right'),
      bottomRight: createResizeHandlers('bottomRight'),
      bottom: createResizeHandlers('bottom'),
      bottomLeft: createResizeHandlers('bottomLeft'),
      left: createResizeHandlers('left'),
    }),
    [createResizeHandlers]
  );

  const handleResizeEnd = useCallback(() => {
    // Same guard as the drag hook: the global listener ends both gestures at once,
    // so a plain drag must not emit an unpaired onResizeEnd.
    const wasResizing = isResizing.current;
    isResizing.current = false;
    touchId.current = null;
    if (wasResizing) {
      onResizeEndRef.current?.();
    }
  }, []);

  return {
    isResizing,
    touchId,
    resizeHandlers,
    handleResize,
    handleResizeEnd,
  };
}
