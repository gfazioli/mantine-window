import {
  ActionIcon,
  Box,
  createVarsResolver,
  Factory,
  factory,
  Flex,
  getRadius,
  getShadow,
  Menu,
  ScrollArea,
  StylesApiProps,
  Text,
  useProps,
  useStyles,
  type BoxProps,
  type MantineColor,
  type MantineRadius,
  type MantineShadow,
} from '@mantine/core';
import { useMergedRef } from '@mantine/hooks';
import React from 'react';
import { IconMinus, IconPlus, IconX } from './ControlIcons';
import { useMantineWindow } from './hooks/use-mantine-window';
import { useResponsiveValue, type ResponsiveValue } from './hooks/use-responsive-value';
import {
  ArrangeColumnsIcon,
  ArrangeRowsIcon,
  FillIcon,
  SnapBottomIcon,
  SnapLeftIcon,
  SnapRightIcon,
  SnapTopIcon,
  TileIcon,
} from './LayoutIcons';
import type { ResizeDirection } from './lib/keyboard-resize';
import type { WindowSnapOptions } from './lib/snap';
import type { WindowZone } from './lib/zones';
import { WindowGroup } from './WindowGroup';
import classes from './Window.module.css';

export type WindowStylesNames =
  | 'root'
  | 'container'
  | 'content'
  | 'header'
  | 'title'
  | 'closeButton'
  | 'collapseButton'
  | 'windowToolsButton'
  | 'resizeHandleTopLeft'
  | 'resizeHandleTop'
  | 'resizeHandleTopRight'
  | 'resizeHandleRight'
  | 'resizeHandleBottomRight'
  | 'resizeHandleBottom'
  | 'resizeHandleBottomLeft'
  | 'resizeHandleLeft'
  | 'zonePreview';

export type WindowCssVariables = {
  root: '--window-background' | '--window-radius' | '--window-shadow';
  container: never;
  content: never;
  header: never;
  title: never;
  closeButton: never;
  collapseButton: never;
  windowToolsButton: never;
  resizeHandleTopLeft: never;
  resizeHandleTop: never;
  resizeHandleTopRight: never;
  resizeHandleRight: never;
  resizeHandleBottomRight: never;
  resizeHandleBottom: never;
  resizeHandleBottomLeft: never;
  resizeHandleLeft: never;
  zonePreview: '--window-radius' | '--window-zone-color';
};

export type ResizableMode = 'none' | 'vertical' | 'horizontal' | 'both';
export type DraggableMode = 'none' | 'window' | 'header' | 'both';

export interface WindowBounds {
  /** Minimum x coordinate (left boundary). Supports pixels (number), viewport width ('10vw'), viewport height ('5vh'), or percentages ('10%'). */
  minX?: number | string;
  /** Maximum x coordinate (right boundary). Supports pixels (number), viewport width ('90vw'), viewport height ('95vh'), or percentages ('90%'). */
  maxX?: number | string;
  /** Minimum y coordinate (top boundary). Supports pixels (number), viewport width ('5vw'), viewport height ('10vh'), or percentages ('10%'). */
  minY?: number | string;
  /** Maximum y coordinate (bottom boundary). Supports pixels (number), viewport width ('95vw'), viewport height ('90vh'), or percentages ('90%'). */
  maxY?: number | string;
}

/** Internal type for position state and callbacks */
export interface WindowPosition {
  x: number | string;
  y: number | string;
}

/** Internal type for size state and callbacks */
export interface WindowSize {
  width: number | string;
  height: number | string;
}

/** Dimension value type: pixels (number), viewport units ('50vw', '30vh'), or percentages ('80%') */
type DimensionValue = ResponsiveValue<number | string>;

export interface WindowBaseProps {
  /** Whether the window is opened for controlled usage */
  opened?: boolean;

  /** Color of the window */
  color?: MantineColor;

  /** Unique id of the window. Used to store window position and size. If not provided, the title is used */
  id?: string;

  /** Title of the window. Used as a fallback id if no id is provided */
  title?: string;

  /** Radius of the window. Supports responsive values. */
  radius?: ResponsiveValue<MantineRadius | (string & {}) | number>;

  /** Whether the window has a border */
  withBorder?: boolean;

  /** Shadow of the window. Supports responsive values. */
  shadow?: ResponsiveValue<MantineShadow>;

  /** Resizable mode of the window */
  resizable?: ResizableMode;

  /** Whether resize handles (top, bottom, left, right) should span the full width/height instead of being centered. When true, side handles avoid corner handles. Default: false */
  fullSizeResizeHandles?: boolean;

  /** Draggable mode of the window */
  draggable?: DraggableMode;

  /** Restricts dragging to one axis: `'x'` moves the window only horizontally, `'y'` only vertically. Programmatic moves (controlled position, layouts) are not restricted. */
  axis?: 'x' | 'y';

  /**
   * Whether one resize handle is focusable and resizes the window from the keyboard: arrow
   * keys by `resizeStep`, Shift + arrows by `resizeShiftStep`, Home / End to the min / max
   * size. It is the bottom-right corner (the right edge when collapsed or `resizable="horizontal"`,
   * the bottom edge when `resizable="vertical"`), exposed as a WAI-ARIA `separator`.
   * @default true
   */
  withKeyboardResize?: boolean;

  /** Pixels added or removed by an arrow key on the keyboard resize handle. @default 10 */
  resizeStep?: number;

  /** Pixels added or removed by Shift + an arrow key on the keyboard resize handle. @default 50 */
  resizeShiftStep?: number;

  /** Accessible name of the keyboard resize handle. @default 'Resize window' */
  resizeHandleLabel?: string;

  /** Whether the window is initially collapsed */
  collapsed?: boolean;

  /** Whether the window has a collapse button */
  withCollapseButton?: boolean;

  /** Whether the window is collapsable */
  collapsable?: boolean;

  /** Whether the window has a close button */
  withCloseButton?: boolean;

  /** Whether to show the tools button (layout options) in the header. Default: true */
  withToolsButton?: boolean;

  /** Whether to wrap children in ScrollArea. Set to false to manage your own scrolling. @default true */
  withScrollArea?: boolean;

  /** Position of the window controls (close, collapse, tools). @default "left" */
  controlsPosition?: 'left' | 'right';

  /** Custom order of window controls. When not set, defaults to ['close', 'collapse', 'tools'] for left position and ['tools', 'collapse', 'close'] for right position. */
  controlsOrder?: ('close' | 'collapse' | 'tools')[];

  /** Called when the window is closed */
  onClose?: () => void;

  // ─── Position (controlled) ──────────────────────────────────────────

  /** Controlled X position. When set, the component does not manage X internally. Supports responsive values. */
  x?: DimensionValue;

  /** Controlled Y position. When set, the component does not manage Y internally. Supports responsive values. */
  y?: DimensionValue;

  // ─── Position (uncontrolled) ────────────────────────────────────────

  /** Initial X position (uncontrolled). Default: 20. Supports responsive values. */
  defaultX?: DimensionValue;

  /** Initial Y position (uncontrolled). Default: 100. Supports responsive values. */
  defaultY?: DimensionValue;

  // ─── Size (controlled) ──────────────────────────────────────────────

  /** Controlled width. When set, the component does not manage width internally. Supports responsive values. */
  width?: DimensionValue;

  /** Controlled height. When set, the component does not manage height internally. Supports responsive values. */
  height?: DimensionValue;

  // ─── Size (uncontrolled) ────────────────────────────────────────────

  /** Initial width (uncontrolled). Default: 400. Supports responsive values. */
  defaultWidth?: DimensionValue;

  /** Initial height (uncontrolled). Default: 400. Supports responsive values. */
  defaultHeight?: DimensionValue;

  // ─── Constraints ────────────────────────────────────────────────────

  /** Minimum width during resize. Supports responsive values. Default: 250 */
  minWidth?: DimensionValue;

  /** Minimum height during resize. Supports responsive values. Default: 100 */
  minHeight?: DimensionValue;

  /** Maximum width during resize. Supports responsive values. If not provided, no maximum limit */
  maxWidth?: DimensionValue;

  /** Maximum height during resize. Supports responsive values. If not provided, no maximum limit */
  maxHeight?: DimensionValue;

  /** Boundaries for dragging the window. Supports responsive values. If not provided, window can be dragged anywhere within viewport */
  dragBounds?: ResponsiveValue<WindowBounds>;

  /**
   * Keeps the window inside its boundary (the viewport or the container). When the boundary is
   * measured and whenever it or the window changes size (a rotated phone, a resized browser
   * window or container, a collapsed window opening), the window moves back inside it and shrinks
   * to fit. A drag never leaves it, even where `dragBounds` would allow, and a pointer resize
   * stops at the viewport edge too. Programmatic moves (controlled `x` / `y`, layouts) are
   * applied as given, until the next such size change fits them too; `dragBounds` only limits
   * the user's drag. `false` restores the 3.3 behavior.
   * @default true
   */
  keepInBounds?: boolean;

  /**
   * Makes the edges of the window stick while it is dragged or resized with the pointer: to the
   * viewport, the container and `dragBounds`; inside a `Window.Group`, to the other windows; or to
   * a grid. An object sets each of them. Holding Alt (Option) suspends it. Default: the group's
   * `snap`, or `false`
   */
  snap?: boolean | WindowSnapOptions;

  /**
   * Zones the window fills when it is dropped with the pointer in them, previewed during the drag.
   * `true` for the halves (left and right edge), the quarters (corners) and the whole area (top
   * edge), or a list of your own. Dragging the window out gives its earlier size back. Holding Alt
   * (Option) suspends them, and so does `axis`. Default: the group's `zones`, or `false`
   */
  zones?: boolean | WindowZone[];

  /** Called once when the window is dropped in a zone, with the zone's id: after the window has taken it, before `onDragEnd`. */
  onZoneDrop?: (zoneId: string) => void;

  // ─── Behavior ───────────────────────────────────────────────────────

  /** Whether to persist position and size in localStorage. You have to set the `id` or `title` prop for persistence to work. Default: false */
  persistState?: boolean;

  /** If true, window is positioned relative to the viewport. If false, positioned relative to parent container. Default: true */
  withinPortal?: boolean;

  /** Called when the window is moved. Receives pixel values. */
  onPositionChange?: (position: { x: number; y: number }) => void;

  /** Called when the window is resized. Receives pixel values. */
  onSizeChange?: (size: { width: number; height: number }) => void;

  /**
   * Called once when a drag gesture starts, after the window has decided the pointer
   * actually starts a drag: a press on a resize handle, on an interactive child
   * (input, button, link, …) or on a `data-no-window-drag` region does not fire it.
   */
  onDragStart?: () => void;

  /** Called once when a drag gesture ends. Always paired with a preceding `onDragStart`. */
  onDragEnd?: () => void;

  /** Called once when a resize gesture starts. */
  onResizeStart?: () => void;

  /** Called once when a resize gesture ends. Always paired with a preceding `onResizeStart`. */
  onResizeEnd?: () => void;

  /**
   * Stacking priority: windows with a higher one stay above the others, whichever is focused,
   * and focus decides among those with the same. Works in a `Window.Group`, and between
   * stand-alone windows with the same `withinPortal`. Default: 0
   */
  priority?: number;

  // ─── Z-index management (ignored when inside a WindowGroup) ─────────

  /**
   * Initial z-index used when the window mounts and after a wrap-around.
   * Defaults to 200 when `withinPortal` is true, 1 otherwise.
   */
  initialZIndex?: number;

  /**
   * Upper bound for the z-index. When a window would exceed this value, the open ones are
   * numbered again from their `initialZIndex`, in the same order. Recommended when the window
   * coexists with Mantine modals or menus so it cannot escalate above them.
   */
  maxZIndex?: number;

  /** Window content */
  children?: React.ReactNode;
}

export interface WindowProps extends BoxProps, WindowBaseProps, StylesApiProps<WindowFactory> {}

export type WindowFactory = Factory<{
  props: WindowProps;
  ref: HTMLDivElement;
  stylesNames: WindowStylesNames;
  vars: WindowCssVariables;
  staticComponents: {
    Group: typeof WindowGroup;
  };
}>;

/** Height of the window header in pixels — must match .header { height } in Window.module.css */
const HEADER_HEIGHT = 40;

export const defaultProps: Partial<WindowProps> = {
  withBorder: true,
  shadow: 'md',
  resizable: 'both',
  draggable: 'both',
  withCloseButton: true,
  withCollapseButton: true,
  collapsable: true,
  withToolsButton: true,
  withScrollArea: true,
  controlsPosition: 'left',
  persistState: false,
  withinPortal: true,
  minWidth: 250,
  minHeight: 100,
  fullSizeResizeHandles: false,
  withKeyboardResize: true,
  keepInBounds: true,
  resizeStep: 10,
  resizeShiftStep: 50,
  resizeHandleLabel: 'Resize window',
};

const varsResolver = createVarsResolver<WindowFactory>((_, { radius, shadow }) => {
  const windowRadius = radius === undefined ? 'var(--mantine-radius-lg)' : getRadius(radius);

  return {
    root: {
      '--window-background': 'var(--mantine-color-default)',
      '--window-radius': windowRadius,
      '--window-shadow': getShadow(shadow),
    },
    container: {},
    content: {},
    header: {},
    title: {},
    closeButton: {},
    collapseButton: {},
    windowToolsButton: {},
    resizeHandleTopLeft: {},
    resizeHandleTop: {},
    resizeHandleTopRight: {},
    resizeHandleRight: {},
    resizeHandleBottomRight: {},
    resizeHandleBottom: {},
    resizeHandleBottomLeft: {},
    resizeHandleLeft: {},
    // Outside the root, so it needs a radius of its own.
    zonePreview: {
      '--window-radius': windowRadius,
      '--window-zone-color': 'var(--mantine-primary-color-filled)',
    },
  };
});

export const Window = factory<WindowFactory>((_props) => {
  const props = useProps('Window', defaultProps, _props);

  const {
    opened,
    color,
    title,
    children,
    resizable,
    draggable,
    axis,
    withKeyboardResize,
    resizeStep,
    resizeShiftStep,
    resizeHandleLabel,
    collapsed,
    withCollapseButton,
    collapsable,
    withCloseButton,
    withToolsButton,
    withScrollArea,
    controlsPosition,
    controlsOrder: controlsOrderProp,
    onClose,
    radius,
    shadow,
    withinPortal,
    persistState,
    minWidth,
    minHeight,
    maxWidth,
    maxHeight,
    dragBounds,
    keepInBounds,
    snap,
    zones,
    onZoneDrop,
    priority,
    x,
    y,
    defaultX,
    defaultY,
    width,
    height,
    defaultWidth,
    defaultHeight,
    onPositionChange,
    onSizeChange,
    onDragStart,
    onDragEnd,
    onResizeStart,
    onResizeEnd,
    initialZIndex,
    maxZIndex,
    withBorder,
    fullSizeResizeHandles,
    mod,
    ref,

    classNames,
    style,
    styles,
    unstyled,
    vars,
    className,

    ...others
  } = props;

  // Resolve responsive radius/shadow before passing to varsResolver
  const resolvedRadius = useResponsiveValue(radius, undefined);
  const resolvedShadow = useResponsiveValue(shadow, 'md' as MantineShadow);

  // Create props with resolved values for varsResolver
  const resolvedProps = { ...props, radius: resolvedRadius, shadow: resolvedShadow };

  const getStyles = useStyles<WindowFactory>({
    name: 'Window',
    props: resolvedProps,
    classes,
    className,
    style,
    classNames,
    styles,
    unstyled,
    vars,
    varsResolver,
  });

  const {
    bringToFront,
    windowRef,
    position,
    size,
    isCollapsed,
    setIsCollapsed,
    isVisible,
    zIndex,
    isActive,
    activeZone,
    withinPortal: resolvedWithinPortal,
    getDragHandleProps,
    getResizeHandleProps,
    handleClose,
    groupCtx,
    applySingleLayout,
  } = useMantineWindow(props);

  const mergedRef = useMergedRef(ref, windowRef);

  const draggableHeader = draggable === 'header' || draggable === 'both';
  const draggableWindow = draggable === 'window' || draggable === 'both';
  // The header is inside the root: when the whole window drags, the root's handler already
  // catches a press on the header, and a second one would start the gesture twice.
  const headerDragHandler = draggable === 'header';

  if (!isVisible) {
    return null;
  }

  // One tab stop per window: the handle that grows it towards the bottom-right, among
  // those rendered (a collapsed window keeps only its side handles).
  const keyboardHandle: ResizeDirection | null =
    !withKeyboardResize || resizable === 'none'
      ? null
      : resizable === 'horizontal'
        ? 'right'
        : resizable === 'vertical'
          ? isCollapsed
            ? null
            : 'bottom'
          : isCollapsed
            ? 'right'
            : 'bottomRight';

  const resizeHandleProps = (direction: ResizeDirection) =>
    getResizeHandleProps(
      direction,
      direction === keyboardHandle ? { keyboard: true, label: resizeHandleLabel } : undefined
    );

  const dragHandleProps = getDragHandleProps();
  const rootPosition = resolvedWithinPortal ? 'fixed' : 'absolute';

  const root = (
    <Box
      ref={mergedRef}
      // On the way down, so what the click does inside the window, such as `sendToBack`, wins.
      onClickCapture={bringToFront}
      mod={[
        {
          'data-with-border': withBorder,
          'data-window-draggable': draggableWindow,
          'data-active': isActive,
        },
        mod,
      ]}
      onMouseDown={draggableWindow ? dragHandleProps.onMouseDown : undefined}
      onTouchStart={draggableWindow ? dragHandleProps.onTouchStart : undefined}
      role="dialog"
      aria-label={title || props.id || 'Window'}
      data-mantine-window
      {...others}
      bg={color}
      {...getStyles('root', {
        style: {
          position: rootPosition,
          left: position.x,
          top: position.y,
          width: size.width,
          height: isCollapsed ? 'auto' : size.height,
          zIndex,
        },
      })}
    >
      <Box {...getStyles('container')}>
        {/* Header */}
        <Box
          {...getStyles('header')}
          mod={{ 'window-draggable': draggableHeader, 'controls-position': controlsPosition }}
          onMouseDown={headerDragHandler ? dragHandleProps.onMouseDown : undefined}
          onTouchStart={headerDragHandler ? dragHandleProps.onTouchStart : undefined}
          onDoubleClick={() => collapsable && setIsCollapsed(!isCollapsed)}
        >
          {(() => {
            // Default order: left=close,collapse,tools — right=tools,collapse,close
            const defaultOrder: ('close' | 'collapse' | 'tools')[] =
              controlsPosition === 'right'
                ? ['tools', 'collapse', 'close']
                : ['close', 'collapse', 'tools'];
            const order = controlsOrderProp ?? defaultOrder;

            const controlElements: Record<string, React.ReactNode> = {
              close: withCloseButton ? (
                <ActionIcon
                  key="close"
                  radius={256}
                  color="red"
                  onClick={handleClose}
                  aria-label="Close window"
                  {...getStyles('closeButton')}
                >
                  <IconX size={14} />
                </ActionIcon>
              ) : null,
              collapse:
                withCollapseButton && collapsable ? (
                  <ActionIcon
                    key="collapse"
                    radius={256}
                    color="yellow"
                    onClick={() => setIsCollapsed(!isCollapsed)}
                    aria-label={isCollapsed ? 'Expand window' : 'Collapse window'}
                    {...getStyles('collapseButton')}
                  >
                    {isCollapsed ? <IconPlus size={14} /> : <IconMinus size={14} />}
                  </ActionIcon>
                ) : null,
              tools:
                withToolsButton && (groupCtx?.showToolsButton ?? true) ? (
                  <Menu key="tools" shadow="md" width={220} position="bottom-start" withArrow>
                    <Menu.Target>
                      <ActionIcon
                        radius={256}
                        color="green"
                        aria-label="Window layout options"
                        {...getStyles('windowToolsButton')}
                      >
                        <FillIcon size={14} />
                      </ActionIcon>
                    </Menu.Target>
                    <Menu.Dropdown>
                      <Menu.Label>Move & Resize</Menu.Label>
                      <Flex justify="space-between" pb="xs" px="sm">
                        <ActionIcon
                          variant="subtle"
                          size="lg"
                          aria-label="Snap left"
                          onClick={() => applySingleLayout('left')}
                        >
                          <SnapLeftIcon />
                        </ActionIcon>
                        <ActionIcon
                          variant="subtle"
                          size="lg"
                          aria-label="Snap right"
                          onClick={() => applySingleLayout('right')}
                        >
                          <SnapRightIcon />
                        </ActionIcon>
                        <ActionIcon
                          variant="subtle"
                          size="lg"
                          aria-label="Snap top"
                          onClick={() => applySingleLayout('top')}
                        >
                          <SnapTopIcon />
                        </ActionIcon>
                        <ActionIcon
                          variant="subtle"
                          size="lg"
                          aria-label="Snap bottom"
                          onClick={() => applySingleLayout('bottom')}
                        >
                          <SnapBottomIcon />
                        </ActionIcon>
                      </Flex>
                      <Menu.Divider />
                      <Menu.Label>Fill & Arrange</Menu.Label>
                      <Flex justify="space-between" pb="xs" px="sm">
                        <ActionIcon
                          variant="subtle"
                          size="lg"
                          aria-label="Fill"
                          onClick={() => applySingleLayout('fill')}
                        >
                          <FillIcon />
                        </ActionIcon>
                        {groupCtx && (
                          <>
                            <ActionIcon
                              variant="subtle"
                              size="lg"
                              aria-label="Arrange columns"
                              onClick={() => groupCtx.applyLayout('arrange-columns')}
                            >
                              <ArrangeColumnsIcon />
                            </ActionIcon>
                            <ActionIcon
                              variant="subtle"
                              size="lg"
                              aria-label="Arrange rows"
                              onClick={() => groupCtx.applyLayout('arrange-rows')}
                            >
                              <ArrangeRowsIcon />
                            </ActionIcon>
                            <ActionIcon
                              variant="subtle"
                              size="lg"
                              aria-label="Tile"
                              onClick={() => groupCtx.applyLayout('tile')}
                            >
                              <TileIcon />
                            </ActionIcon>
                          </>
                        )}
                      </Flex>
                      {groupCtx && (
                        <>
                          <Menu.Divider />
                          <Menu.Item onClick={() => groupCtx.collapseAll()}>Collapse all</Menu.Item>
                          <Menu.Item onClick={() => groupCtx.expandAll()}>Expand all</Menu.Item>
                          <Menu.Item color="red" onClick={() => groupCtx.closeAll()}>
                            Close all
                          </Menu.Item>
                        </>
                      )}
                    </Menu.Dropdown>
                  </Menu>
                ) : null,
            };

            const controlsGroup = (
              <Flex align="center" gap={8}>
                {order.map((name) => controlElements[name])}
              </Flex>
            );

            const titleGroup = (
              <Flex align="center" gap="xs" miw={0}>
                <Text truncate {...getStyles('title')}>
                  {title}
                </Text>
              </Flex>
            );

            return (
              <Flex
                align="center"
                gap="xs"
                miw={0}
                justify={controlsPosition === 'right' ? 'space-between' : undefined}
                w={controlsPosition === 'right' ? '100%' : undefined}
              >
                {controlsPosition === 'left' ? (
                  <>
                    {controlsGroup}
                    {titleGroup}
                  </>
                ) : (
                  <>
                    {titleGroup}
                    {controlsGroup}
                  </>
                )}
              </Flex>
            );
          })()}
        </Box>

        {/* Content */}
        {!isCollapsed && (
          <>
            {withScrollArea ? (
              <ScrollArea
                {...getStyles('content', {
                  style: {
                    height: Math.max(0, size.height - HEADER_HEIGHT),
                  },
                })}
              >
                {children}
              </ScrollArea>
            ) : (
              <Box
                {...getStyles('content', {
                  style: {
                    height: Math.max(0, size.height - HEADER_HEIGHT),
                    overflow: 'hidden',
                  },
                })}
              >
                {children}
              </Box>
            )}

            {/* Resize handles - only when not collapsed */}
            {resizable !== 'none' && (
              <>
                {/* Corner handles */}
                {resizable === 'both' && (
                  <>
                    <Box {...resizeHandleProps('topLeft')} {...getStyles('resizeHandleTopLeft')} />
                    <Box
                      {...resizeHandleProps('topRight')}
                      {...getStyles('resizeHandleTopRight')}
                    />
                    <Box
                      {...resizeHandleProps('bottomRight')}
                      {...getStyles('resizeHandleBottomRight')}
                    />
                    <Box
                      {...resizeHandleProps('bottomLeft')}
                      {...getStyles('resizeHandleBottomLeft')}
                    />
                  </>
                )}

                {/* Vertical handles */}
                {(resizable === 'vertical' || resizable === 'both') && (
                  <>
                    <Box
                      data-full-size={fullSizeResizeHandles || undefined}
                      {...resizeHandleProps('top')}
                      {...getStyles('resizeHandleTop')}
                    />
                    <Box
                      data-full-size={fullSizeResizeHandles || undefined}
                      {...resizeHandleProps('bottom')}
                      {...getStyles('resizeHandleBottom')}
                    />
                  </>
                )}
              </>
            )}
          </>
        )}

        {/* Horizontal handles - always available for horizontal resize even when collapsed */}
        {resizable !== 'none' && (resizable === 'horizontal' || resizable === 'both') && (
          <>
            <Box
              data-full-size={fullSizeResizeHandles || undefined}
              {...resizeHandleProps('right')}
              {...getStyles('resizeHandleRight')}
            />
            <Box
              data-full-size={fullSizeResizeHandles || undefined}
              {...resizeHandleProps('left')}
              {...getStyles('resizeHandleLeft')}
            />
          </>
        )}
      </Box>
    </Box>
  );

  return (
    <>
      {/* Before the window, with its z-index: under it, and over the windows it is above. */}
      {activeZone && (
        <Box
          key="zone-preview"
          aria-hidden
          data-zone={activeZone.id}
          {...getStyles('zonePreview', {
            style: {
              position: rootPosition,
              left: activeZone.x,
              top: activeZone.y,
              width: activeZone.width,
              height: activeZone.height,
              zIndex,
            },
          })}
        />
      )}
      {root}
    </>
  );
});

Window.classes = classes;
Window.displayName = 'Window';
Window.Group = WindowGroup;
