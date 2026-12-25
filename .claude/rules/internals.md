---
paths:
  - "package/src/**"
---

# Window internals

## Hooks (`package/src/hooks/`)

`Window` is built on the public headless hook, so the hook and the component cannot drift apart:
- `use-mantine-window`: the orchestrator; resolves responsive props, owns `use-window-state`, the `Window.Group` wiring and the single-window layouts; feeds `use-drag-resize` in controlled mode.
- `use-drag-resize` (**public** `useDragResize`): element ref, controlled/uncontrolled position and size in any unit, boundary tracking, drag, pointer and keyboard resize, the document listeners, prop getters.
- `use-window-drag`: mouse/touch drag, the interactive-target bail-out, the `axis` lock; measures the element once per gesture (`getRect`) for the bounds.
- `use-window-zones`: the zone under the pointer, the trigger a drag started in, the size to give back.
- `use-window-resize`: pointer resize in all 8 directions. `use-window-state`: visibility, collapse, z-index, localStorage persistence. `use-window-dimensions`: viewport size and the offset parent's size (`0` until measured; jsdom never has an offset parent), padding included (`lib/observe-inner-size.ts`, also for the group). A group within a portal takes the viewport's size instead: its own `div` has none. `use-window-constraints`: position, size, min/max and drag bounds to px.
- During a gesture the hooks move the element through `gestureSetters` (`use-drag-resize`), which drop a call that puts it where it already is: with a grid most moves do.
- A click raises the window in the capture phase, so a `sendToBack` called by a button inside it wins.
- `groupRef` gets the context value without `snap` and `zones`: written inline they are new on every render, and `groupRef={setState}` would loop.
- `bringToFront` runs from `Window`'s `onDragStart` / `onResizeStart` wrappers, not inside the gesture hooks.

## Snapping and drop zones (issues #59, #60)

- `lib/snap.ts` and `lib/zones.ts` are pure: lines, distances, rectangles. The hooks pass them the boundary, the `dragBounds` and the other windows' `getRect()`, read once per gesture when it first moves.
- **Order**: the drag limits first, then snapping, which ignores a line the limits would pull the window away from. On a resize the pointer's travel is snapped first and the min/max sizes are applied to it, so they win. A line within the threshold beats the grid; a zone beats both on drop.
- **Alt** is read from each move event; pressed or released with the pointer still, `handleAlt` replays the last move.
- **Coordinates**: `toLocal` in `use-drag-resize` is the one place that turns the pointer's client coordinates into those of `position` (the parent's padding edge, scrolled); the gesture hooks call it at each move, never once per gesture, so nothing that scrolls leaves the window behind. `handleScroll` replays the last move while the wheel turns, and only then: a window that alone makes its container scroll (`keepInBounds={false}`) shrinks it as it moves back, and following that scroll would never stop. A test with the container at 0,0 and nothing scrolled does not see a mistake here.
- `DRAG_SLOP` (4px): a press is a drag, for a zone and for the size to give back, only past it. A click on a docked window's title bar must not undock it. With `snap` or `zones` on, the window does not move at all before it (`waitsForSlop`), or a click that slips by 2px would leave it off its line.
- A drag that starts inside a trigger ignores that zone until the pointer leaves it: a window docked at the top has its title bar in the trigger of `fill`.
- The size to give back lasts for as long as the element keeps the size its zone gave it (`fitZoned` follows a boundary that shrinks it); any other resize makes the size the user's.
- A touch the system takes over (`touchcancel`, a finger that vanished, an unmount) ends the drag without dropping in the zone.
- The preview is a sibling rendered before the root, not a child: the root clips. It keeps one key, so going from a zone to another glides.

## Stacking (issue #62)

`lib/stacking.ts` is shared by `Window.Group` (state) and stand-alone windows (`lib/standalone-stack.ts`, one stack per page for portal windows and one for contained ones). Items are in focus order; the paint order is that list sorted by `priority`, stably. A focus raises only what has to be raised, so clicking the window already on top changes nothing. Past `maxZIndex` everything is renumbered from `initialZIndex` in the same order. Closed stand-alone windows leave the stack, or they would use up the values under `maxZIndex`.

`activeWindow` is the open window focused last, not the one painted on top.

## Keyboard resizing

One handle per window is a focusable WAI-ARIA `separator` (`withKeyboardResize`, default on): the bottom-right corner, the right edge when collapsed or `resizable="horizontal"`, the bottom edge for `resizable="vertical"`. Arrows move the handle's edge by `resizeStep` (10), Shift by `resizeShiftStep` (50), Home/End to min/max; the boundary is the hard limit. Each key press fires `onResizeStart` → `onSizeChange` → `onResizeEnd`. The focus mark is drawn inside the window (the root clips with `overflow: hidden`) plus a `:has()` outline on the root.

## Touch screens and small boundaries (issue #61)

- **One finger per gesture**: a touch gesture records `changedTouches[0].identifier` at its start and follows only that finger (`touchmove` / `touchend` look it up in `changedTouches`); never `touches[0]`, which made a window follow another window's finger. A `touchstart` (document, capture) ends a touch gesture whose finger is gone.
- **One touch gesture at a time**: a second finger on the same element while the first drags or resizes it is ignored. `guardPress` in the prop getters applies this and the emulated-mouse check to every drag and resize handle; `activeTouchId()` reads the gesture hooks' `touchId`, cleared when their gesture ends.
- **Mouse events emulated after a tap** never start a gesture: Chromium's `sourceCapabilities.firesTouchEvents` decides when present, elsewhere a press within 800 ms and 16px of where a touch ended. Mouse events never move a touch gesture.
- **A swipe on overflowing content scrolls it** (touch only): `isInScrollableContent` walks from the target to the drag handle looking for an element with `overflow` auto / scroll / overlay that actually overflows. The mouse still drags from anywhere.
- **No `preventDefault()` on `touchstart`**: React registers it as passive (ignored, logs an error). The header's `touch-action: none` and the document's non-passive `touchmove` listener stop the page scrolling.
- **One drag handler per press**: with `draggable="both"` only the root has the handlers; a header handler too started every gesture twice. The header has no `onClick` either.
- **`keepInBounds`** (default `true`, in `useDragResize`; `false` = the 3.3 behaviour): when the boundary is measured or resized, and when the element itself resizes (a `ResizeObserver`: a collapsed window reopening), the element moves back inside the boundary (`clampToArea` on the rendered box) and shrinks to fit. Not into `dragBounds`: the fit also runs after programmatic resizes (snap / tile layouts), and dragBounds would pull a snapped window off its layout. Only what overflows as rendered shrinks: a collapsed window keeps its expanded height. During a drag, `dragBounds` can only narrow the boundary (`keepInBounds` in `applyDragBounds`). Pointer resizing stops at the viewport too (`containerMaxWidth` is the viewport in portal mode; `0` = unmeasured = no limit). Programmatic moves are applied as given until the next size change of the boundary or the element.
- **Coarse pointers** (CSS): bigger handle hit areas (inward), 20px title-bar buttons, glyphs visible under `(hover: none)`.
- To check on a real engine: puppeteer-core's `KnownDevices['iPhone 13']` with `page.touchscreen` (multi-touch through the returned `TouchHandle`) reproduces all of the above.

## Tests

Component tests use `@testing-library/react` with the custom `renderWithMantine` helper. Mantine `Menu` (Popover/floating-ui) does not work in jsdom: menu interactions are checked visually with `yarn dev`.
