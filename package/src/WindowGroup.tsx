import { Box, factory, Factory, useProps, type BoxProps } from '@mantine/core';
import { useMergedRef, useViewportSize } from '@mantine/hooks';
import React, {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { observeInnerSize } from './lib/observe-inner-size';
import type { WindowSnapOptions } from './lib/snap';
import {
  bringToFront as focusInStack,
  removeFromStack,
  sendToBack as sendToBackInStack,
  toStackOrder,
  updateInStack,
  type StackItem,
} from './lib/stacking';
import type { WindowZone } from './lib/zones';
import {
  WindowGroupProvider,
  type WindowCallbacks,
  type WindowGroupContextValue,
  type WindowGroupWindowState,
  type WindowLayout,
  type ZIndexStrategy,
} from './WindowGroup.context';

export interface WindowGroupProps extends BoxProps {
  /** Unique group identifier */
  id?: string;

  /** Whether windows in this group use portal positioning. Default: false */
  withinPortal?: boolean;

  /** Whether to show the tools button on windows in this group. Default: true */
  showToolsButton?: boolean;

  /** Initial layout to apply after windows have registered. Applied once on mount. */
  defaultLayout?: WindowLayout;

  /**
   * Starting z-index for the stacking context of this group. Defaults to 200 when
   * `withinPortal` is true, 1 otherwise — matching the previous hardcoded values.
   */
  initialZIndex?: number;

  /**
   * Upper bound for z-index values. When the `'increment'` strategy would exceed this
   * value, the windows are numbered again from `initialZIndex`, in the same order. Ignored
   * when `'normalize'` is in use, since z-indexes are derived directly from the stacking
   * order and already stay compact. Recommended when the group coexists with Mantine
   * modals/menus.
   */
  maxZIndex?: number;

  /**
   * How z-indexes are assigned when a window is focused or registered.
   *
   * - `'increment'` (default): the focused window goes one above the highest beneath it, so
   *   the values grow. Can exceed modal z-indexes unless `maxZIndex` is set.
   * - `'normalize'`: z-indexes are derived from the stacking order. Values always
   *   stay within `initialZIndex .. initialZIndex + N - 1`. Recommended for
   *   long-running applications or when Mantine modals/menus are used alongside.
   */
  zIndexStrategy?: ZIndexStrategy;

  /** Default `snap` of the windows in this group: each can set its own, or turn it off. Default: false */
  snap?: boolean | WindowSnapOptions;

  /** Default `zones` of the windows in this group: each can set its own, or turn them off. Default: false */
  zones?: boolean | WindowZone[];

  /** Ref to access group API imperatively (applyLayout, closeAll, etc.) */
  groupRef?: React.Ref<WindowGroupContextValue>;

  /** Called when a layout is applied */
  onLayoutChange?: (layout: WindowLayout) => void;

  /** Children (Window components) */
  children?: React.ReactNode;
}

export type WindowGroupStylesNames = 'root';

export type WindowGroupFactory = Factory<{
  props: WindowGroupProps;
  ref: HTMLDivElement;
  stylesNames: WindowGroupStylesNames;
}>;

interface GroupStackItem extends StackItem {
  isVisible: boolean;
}

const defaultGroupProps: Partial<WindowGroupProps> = {
  withinPortal: false,
  showToolsButton: true,
  zIndexStrategy: 'increment',
};

export const WindowGroup = factory<WindowGroupFactory>((_props) => {
  const props = useProps('WindowGroup', defaultGroupProps, _props);
  const {
    id: groupId = 'window-group',
    withinPortal = false,
    showToolsButton = true,
    defaultLayout,
    initialZIndex: initialZIndexProp,
    maxZIndex,
    zIndexStrategy = 'increment',
    snap,
    zones,
    groupRef,
    onLayoutChange,
    children,
    style,
    ref,
    ...others
  } = props;

  const initialZIndex = initialZIndexProp ?? (withinPortal ? 200 : 1);

  // Registry: state snapshots + callbacks. Kept in refs because we don't want every Window
  // position update to invalidate consumers of the context. Changes are signaled via
  // `registryVersion` for callers that must react to registry topology.
  const registryRef = useRef<Map<string, WindowGroupWindowState>>(new Map());
  const callbacksRef = useRef<Map<string, WindowCallbacks>>(new Map());
  const [registryVersion, bumpRegistry] = useReducer((n: number) => n + 1, 0);

  // The windows in focus order, last focused last, with the z-index each has under the
  // `'increment'` strategy; `'normalize'` derives it from the position in the stack instead.
  const [items, setItems] = useState<GroupStackItem[]>([]);
  const stackOrder = useMemo(() => toStackOrder(items).map((item) => item.id), [items]);
  const activeWindow = items.filter((item) => item.isVisible).pop()?.id ?? null;

  // The area the layouts fill: the viewport for windows within a portal, as they are fixed to it.
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const containerRef = useMergedRef(setContainer, ref);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const viewportSize = useViewportSize();
  const { width: containerWidth, height: containerHeight } = withinPortal
    ? viewportSize
    : containerSize;

  useEffect(
    () => (container ? observeInnerSize(container, setContainerSize) : undefined),
    [container]
  );

  const onLayoutChangeRef = useRef(onLayoutChange);
  onLayoutChangeRef.current = onLayoutChange;

  const registerWindow = useCallback(
    (windowId: string, state: WindowGroupWindowState, callbacks: WindowCallbacks) => {
      registryRef.current.set(windowId, state);
      callbacksRef.current.set(windowId, callbacks);

      setItems((prev) =>
        prev.some((item) => item.id === windowId)
          ? prev
          : focusInStack(
              [
                ...prev,
                {
                  id: windowId,
                  priority: state.priority,
                  isVisible: state.isVisible,
                  zIndex: initialZIndex + 1,
                  initialZIndex,
                  maxZIndex,
                },
              ],
              windowId
            )
      );
      bumpRegistry();
    },
    [initialZIndex, maxZIndex]
  );

  const unregisterWindow = useCallback((windowId: string) => {
    registryRef.current.delete(windowId);
    callbacksRef.current.delete(windowId);
    setItems((prev) => removeFromStack(prev, windowId));
    bumpRegistry();
  }, []);

  const updateWindowState = useCallback(
    (windowId: string, state: Partial<WindowGroupWindowState>) => {
      const current = registryRef.current.get(windowId);
      if (!current) {
        return;
      }

      const next = { ...current, ...state };
      registryRef.current.set(windowId, next);

      const { priority, isVisible } = next;
      if (priority !== current.priority || isVisible !== current.isVisible) {
        setItems((prev) => updateInStack(prev, windowId, { priority, isVisible }));
      }
    },
    []
  );

  const getZIndex = useCallback(
    (windowId: string) => {
      if (zIndexStrategy === 'normalize') {
        return initialZIndex + Math.max(0, stackOrder.indexOf(windowId));
      }
      return items.find((item) => item.id === windowId)?.zIndex ?? initialZIndex;
    },
    [zIndexStrategy, stackOrder, items, initialZIndex]
  );

  const bringToFront = useCallback((windowId: string) => {
    setItems((prev) => focusInStack(prev, windowId));
  }, []);

  const sendToBack = useCallback((windowId: string) => {
    setItems((prev) => sendToBackInStack(prev, windowId));
  }, []);

  const getSnapTargets = useCallback(
    (windowId: string) =>
      Array.from(callbacksRef.current.entries())
        .filter(([id]) => id !== windowId && registryRef.current.get(id)?.isVisible)
        .map(([, callbacks]) => callbacks.getRect()),
    []
  );

  const getWindowIds = useCallback(() => {
    return Array.from(registryRef.current.keys());
  }, []);

  // ─── Layout presets — call Window callbacks directly ──────────────

  const pendingLayoutRef = useRef<WindowLayout | null>(null);

  const applyLayout = useCallback(
    (layout: WindowLayout) => {
      const w = containerWidth;
      const h = containerHeight;

      // Defer only when the registry is empty (dynamic rendering not yet flushed) or the
      // container hasn't been measured. Flushed by the effect below once both become ready.
      if (registryRef.current.size === 0 || w <= 0 || h <= 0) {
        pendingLayoutRef.current = layout;
        return;
      }

      const visibleWindows = Array.from(registryRef.current.entries()).filter(
        ([, state]) => state.isVisible && !state.isCollapsed
      );

      // Registry is populated but nothing is currently visible — treat as a no-op
      // (matches pre-v3.1 behavior). Clear any pending layout so a later ready-trigger
      // doesn't apply a stale choice.
      if (visibleWindows.length === 0) {
        pendingLayoutRef.current = null;
        return;
      }

      const gap = 4;

      const positionWindow = (
        windowId: string,
        x: number,
        y: number,
        width: number,
        height: number
      ) => {
        const cb = callbacksRef.current.get(windowId);
        if (cb) {
          cb.setPosition({ x, y });
          cb.setSize({ width, height });
        }
        updateWindowState(windowId, { x, y, width, height });
      };

      // Group layouts only — single-window layouts are handled by the Window itself
      switch (layout) {
        case 'arrange-columns': {
          const count = visibleWindows.length;
          const colW = Math.max(0, (w - gap * (count - 1)) / count);
          visibleWindows.forEach(([id], i) => {
            positionWindow(id, i * (colW + gap), 0, colW, h);
          });
          break;
        }
        case 'arrange-rows': {
          const count = visibleWindows.length;
          const rowH = Math.max(0, (h - gap * (count - 1)) / count);
          visibleWindows.forEach(([id], i) => {
            positionWindow(id, 0, i * (rowH + gap), w, rowH);
          });
          break;
        }
        case 'tile': {
          const count = visibleWindows.length;
          const cols = Math.ceil(Math.sqrt(count));
          const rows = Math.ceil(count / cols);
          const cellW = Math.max(0, (w - gap * (cols - 1)) / cols);
          const cellH = Math.max(0, (h - gap * (rows - 1)) / rows);
          visibleWindows.forEach(([id], i) => {
            const col = i % cols;
            const row = Math.floor(i / cols);
            positionWindow(id, col * (cellW + gap), row * (cellH + gap), cellW, cellH);
          });
          break;
        }
        default:
          // Single-window layouts (snap-left, etc.) are not handled by the Group
          return;
      }
      pendingLayoutRef.current = null;
      onLayoutChangeRef.current?.(layout);
    },
    [containerWidth, containerHeight, updateWindowState]
  );

  // Flush any deferred layout when registry + container dimensions become ready
  useEffect(() => {
    const pending = pendingLayoutRef.current;
    if (pending && containerWidth > 0 && containerHeight > 0 && registryRef.current.size > 0) {
      const raf = requestAnimationFrame(() => {
        if (pendingLayoutRef.current === pending) {
          applyLayout(pending);
        }
      });
      return () => cancelAnimationFrame(raf);
    }
    return undefined;
  }, [registryVersion, containerWidth, containerHeight, applyLayout]);

  // ─── Global actions — call Window callbacks directly ──────────────

  const closeAll = useCallback(() => {
    // Route through each window's own close handler (not setIsVisible directly) so that
    // `onClose` fires and controlled windows (with `opened`) stay in sync — see issue #36.
    callbacksRef.current.forEach((cb) => cb.requestClose());
  }, []);

  const collapseAll = useCallback(() => {
    callbacksRef.current.forEach((cb, windowId) => {
      const state = registryRef.current.get(windowId);
      if (state?.collapsable) {
        cb.setIsCollapsed(true);
      }
    });
  }, []);

  const expandAll = useCallback(() => {
    callbacksRef.current.forEach((cb, windowId) => {
      const state = registryRef.current.get(windowId);
      if (state?.collapsable) {
        cb.setIsCollapsed(false);
      }
    });
  }, []);

  // ─── Apply default layout after windows register ───────────────────

  const defaultLayoutAppliedRef = useRef(false);

  useEffect(() => {
    if (!defaultLayout || defaultLayoutAppliedRef.current) {
      return;
    }

    const raf = requestAnimationFrame(() => {
      if (registryRef.current.size > 0 && containerWidth > 0 && containerHeight > 0) {
        applyLayout(defaultLayout);
        defaultLayoutAppliedRef.current = true;
      }
    });

    return () => cancelAnimationFrame(raf);
  }, [defaultLayout, applyLayout, containerWidth, containerHeight, registryVersion]);

  // ─── Context value ──────────────────────────────────────────────────

  const api: WindowGroupContextValue = useMemo(
    () => ({
      groupId,
      withinPortal,
      containerWidth,
      containerHeight,
      registerWindow,
      unregisterWindow,
      updateWindowState,
      getZIndex,
      bringToFront,
      sendToBack,
      applyLayout,
      closeAll,
      collapseAll,
      expandAll,
      getWindowIds,
      stackOrder,
      activeWindow,
      getSnapTargets,
      showToolsButton,
    }),
    [
      groupId,
      withinPortal,
      containerWidth,
      containerHeight,
      registerWindow,
      unregisterWindow,
      updateWindowState,
      getZIndex,
      bringToFront,
      sendToBack,
      applyLayout,
      closeAll,
      collapseAll,
      expandAll,
      getWindowIds,
      stackOrder,
      activeWindow,
      getSnapTargets,
      showToolsButton,
    ]
  );

  // Expose group API via groupRef for external control. Without `snap` and `zones`: written inline
  // they are new on every render, and a new handle each time would loop with `groupRef={setApi}`.
  useImperativeHandle(groupRef, () => api, [api]);

  const contextValue = useMemo(() => ({ ...api, snap, zones }), [api, snap, zones]);

  const mergedStyle = {
    position: 'relative' as const,
    ...((typeof style === 'object' && style) || {}),
  };

  return (
    <Box ref={containerRef} style={mergedStyle} {...others}>
      <WindowGroupProvider value={contextValue}>{children}</WindowGroupProvider>
    </Box>
  );
});

WindowGroup.displayName = 'WindowGroup';
