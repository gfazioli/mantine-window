import { createContext, useContext } from 'react';
import type { WindowRect, WindowSnapOptions } from './lib/snap';
import type { WindowZone } from './lib/zones';
import type { WindowPosition, WindowSize } from './Window';

/** Layouts that operate on a single window (no Group required) */
export type SingleWindowLayout = 'snap-left' | 'snap-right' | 'snap-top' | 'snap-bottom' | 'fill';

/** Layouts that operate on all windows in a Group */
export type GroupLayout = 'arrange-columns' | 'arrange-rows' | 'tile';

/** All layout types */
export type WindowLayout = SingleWindowLayout | GroupLayout;

/**
 * Strategy for assigning z-index when a window is brought to front.
 *
 * - `'increment'` (default): the focused window goes one above the highest beneath it.
 *   The values grow with each change of window and can eventually exceed modal/menu
 *   z-indexes. A `maxZIndex` cap is recommended when using this strategy.
 * - `'normalize'`: derive z-indexes from an ordered stack of window ids. The
 *   active window gets the highest among those with its `priority`, and values stay
 *   compact (`initialZIndex .. initialZIndex + N - 1`). Recommended for long-running apps.
 */
export type ZIndexStrategy = 'increment' | 'normalize';

export interface WindowGroupWindowState {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isVisible: boolean;
  isCollapsed: boolean;
  collapsable: boolean;
  priority: number;
}

/** Callbacks that each Window registers with the Group so the Group can control it */
export interface WindowCallbacks {
  setPosition: (position: WindowPosition) => void;
  setSize: (size: WindowSize) => void;
  setIsCollapsed: (collapsed: boolean) => void;
  setIsVisible: (visible: boolean) => void;
  /**
   * Mirrors the window's own close handler (the title-bar "✕" button): invokes `onClose`
   * and, only for uncontrolled windows, hides the window. `Group.closeAll` calls this
   * instead of `setIsVisible(false)` so it fires `onClose` and respects the controlled
   * `opened` prop (issue #36).
   */
  requestClose: () => void;
  /** The rectangle as rendered (a collapsed window is as tall as its header), for the others to snap to. */
  getRect: () => WindowRect;
}

export interface WindowGroupContextValue {
  /** Unique group identifier */
  groupId: string;

  /** Whether this group uses portal or container positioning */
  withinPortal: boolean;

  /** Size of the area the layouts fill: the group's own, or the viewport's with `withinPortal` */
  containerWidth: number;
  containerHeight: number;

  /** Register a window with the group (state + callbacks) */
  registerWindow: (id: string, state: WindowGroupWindowState, callbacks: WindowCallbacks) => void;

  /** Unregister a window from the group */
  unregisterWindow: (id: string) => void;

  /** Update a window's state snapshot in the registry (for Group to read) */
  updateWindowState: (id: string, state: Partial<WindowGroupWindowState>) => void;

  /** Get the z-index for a specific window */
  getZIndex: (windowId: string) => number;

  /** Bring a specific window to front within the group, under those with a higher priority */
  bringToFront: (windowId: string) => void;

  /** Send a specific window behind the others with its priority */
  sendToBack: (windowId: string) => void;

  /**
   * The open window focused last (dragged, resized, clicked, brought to front or just mounted),
   * even when one with a higher priority is painted above it. `null` when none is open.
   */
  activeWindow: string | null;

  /** Apply a layout preset to all visible windows */
  applyLayout: (layout: WindowLayout) => void;

  /** Close all windows in the group */
  closeAll: () => void;

  /** Minimize (collapse) all windows in the group */
  collapseAll: () => void;

  /** Expand all collapsed windows in the group */
  expandAll: () => void;

  /** Get all registered window IDs */
  getWindowIds: () => string[];

  /** Current stacking order (bottom to top). Read-only snapshot exposed for introspection. */
  stackOrder: string[];

  /** Default `snap` of the windows in this group. For the windows: not set on `groupRef` */
  snap?: boolean | WindowSnapOptions;

  /** Default `zones` of the windows in this group. For the windows: not set on `groupRef` */
  zones?: boolean | WindowZone[];

  /** The rectangles of the other visible windows, for a window to snap to */
  getSnapTargets: (windowId: string) => WindowRect[];

  /** Whether the tools button should be shown (true when inside a group) */
  showToolsButton: boolean;
}

const WindowGroupContext = createContext<WindowGroupContextValue | null>(null);

export const WindowGroupProvider = WindowGroupContext.Provider;

export function useWindowGroupContext(): WindowGroupContextValue | null {
  return useContext(WindowGroupContext);
}
