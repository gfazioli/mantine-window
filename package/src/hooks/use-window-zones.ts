import { shallowEqual } from '@mantine/hooks';
import { useRef, useState, type RefObject } from 'react';
import { findZone, type WindowActiveZone, type WindowZone } from '../lib/zones';

type Size = { width: number; height: number };

/** How far the pointer travels before a press counts as a drag, for a zone and for leaving one. */
export const DRAG_SLOP = 4;

export interface UseWindowZonesOptions {
  /** `null` when there are none, or when dragging is locked to one axis. */
  zones: true | WindowZone[] | null;
  withinPortal: boolean;
  /** Size of the boundary; `0` means not measured yet, so no zone. */
  area: Size;
  elementRef: RefObject<HTMLElement | null>;
}

/** The zone under the pointer during a drag, and the size to give back when leaving one. */
export function useWindowZones({ zones, withinPortal, area, elementRef }: UseWindowZonesOptions) {
  const [activeZone, setActiveZone] = useState<WindowActiveZone | null>(null);
  const activeZoneRef = useRef<WindowActiveZone | null>(null);

  // The trigger the drag started in, until the pointer leaves it.
  const startZoneId = useRef<string | null>(null);

  // The size a zone gave the element, and the one it had before. It lasts for as long as the
  // element keeps the first: a resize makes the size the user's again.
  const zoned = useRef<{ size: Size; restore: Size } | null>(null);

  /** A side may have kept its size in the zone: a controlled `width` or `height` does. */
  const isZoned = (size: Size) => {
    const sizes = zoned.current ? [zoned.current.size, zoned.current.restore] : [];
    return (['width', 'height'] as const).every((side) =>
      sizes.some((other) => Math.abs(size[side] - other[side]) < 1)
    );
  };

  const activate = (zone: WindowActiveZone | null) => {
    activeZoneRef.current = zone;
    // The same zone on the next move is a new object, not a change.
    setActiveZone((prev) => (shallowEqual(prev, zone) ? prev : zone));
  };

  const find = (clientX: number, clientY: number) => {
    if (!zones || area.width <= 0 || area.height <= 0) {
      return null;
    }
    if (withinPortal) {
      return findZone(zones, { x: clientX, y: clientY }, area);
    }

    const parent = elementRef.current?.offsetParent;
    if (!parent) {
      return null;
    }
    // The element is positioned from the padding edge of its parent, and scrolls with it.
    const rect = parent.getBoundingClientRect();
    return findZone(
      zones,
      {
        x: clientX - rect.left - parent.clientLeft + parent.scrollLeft,
        y: clientY - rect.top - parent.clientTop + parent.scrollTop,
      },
      area
    );
  };

  const startZones = (clientX: number, clientY: number) => {
    const found = find(clientX, clientY);
    startZoneId.current = found?.hasTrigger ? found.zone.id : null;
  };

  /** `suspended`: the modifier is held, so the element moves freely. */
  const moveZones = (clientX: number, clientY: number, suspended: boolean) => {
    const zone = find(clientX, clientY)?.zone ?? null;
    // A window docked at the top is dragged by a title bar that sits in a trigger: moving it
    // sideways must not fill the area.
    if (zone?.id !== startZoneId.current) {
      startZoneId.current = null;
    }
    activate(suspended || startZoneId.current !== null ? null : zone);
  };

  /** Ends the drag: the zone to take, if the element was dropped in one. */
  const endZones = (dropped: boolean, size: Size): WindowActiveZone | null => {
    const zone = dropped ? activeZoneRef.current : null;
    activate(null);
    if (zone) {
      zoned.current = { size: { width: zone.width, height: zone.height }, restore: size };
    }
    return zone;
  };

  /** The size to give back to an element dragged out of its zone, once: then it is the user's. */
  const takeRestoreSize = (size: Size): Size | null => {
    const restore = zones && isZoned(size) && zoned.current?.restore;
    zoned.current = null;
    return restore || null;
  };

  /** The boundary shrank the element: it is still in its zone. */
  const fitZoned = (from: Size, to: Size) => {
    if (zoned.current && isZoned(from)) {
      zoned.current = { ...zoned.current, size: to };
    }
  };

  return { activeZone, startZones, moveZones, endZones, takeRestoreSize, fitZoned };
}
