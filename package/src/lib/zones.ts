import { convertToPixels } from './convert-to-pixels';
import type { WindowRect } from './snap';
import { clampToArea } from './window-constraints';

/** A rectangle in pixels, `vw`, `vh` or percentages of the boundary. */
export interface WindowZoneRect {
  x: number | string;
  y: number | string;
  width: number | string;
  height: number | string;
}

export interface WindowZone extends WindowZoneRect {
  /** Passed to `onZoneDrop`. */
  id: string;

  /**
   * Where the pointer has to go for the zone to answer, in the same units. A drag that starts
   * inside a trigger has to leave it first. Without one, the zone answers over its whole rectangle.
   */
  trigger?: WindowZoneRect;
}

/** The zones of `zones={true}`: the halves, the quarters and the whole area. */
export type WindowEdgeZoneId =
  | 'left'
  | 'right'
  | 'fill'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right';

/** The zone under the pointer, in pixels: the rectangle the element takes if it is dropped now. */
export interface WindowActiveZone extends WindowRect {
  id: string;
}

type Point = { x: number; y: number };
type Area = { width: number; height: number };

/** How close to an edge the pointer triggers a built-in zone, and how far a corner reaches along it. */
const EDGE_SIZE = 16;
const CORNER_SIZE = 48;

/** The parts of the area a window can take: the built-in zones and the layouts of the tools menu. */
const AREA_PARTS = {
  left: { x: 0, y: 0, width: '50%', height: '100%' },
  right: { x: '50%', y: 0, width: '50%', height: '100%' },
  top: { x: 0, y: 0, width: '100%', height: '50%' },
  bottom: { x: 0, y: '50%', width: '100%', height: '50%' },
  fill: { x: 0, y: 0, width: '100%', height: '100%' },
  'top-left': { x: 0, y: 0, width: '50%', height: '50%' },
  'top-right': { x: '50%', y: 0, width: '50%', height: '50%' },
  'bottom-left': { x: 0, y: '50%', width: '50%', height: '50%' },
  'bottom-right': { x: '50%', y: '50%', width: '50%', height: '50%' },
} satisfies Record<WindowEdgeZoneId | 'top' | 'bottom', WindowZoneRect>;

function getEdgeZoneId({ x, y }: Point, { width, height }: Area): WindowEdgeZoneId | null {
  const atTop = y <= EDGE_SIZE;
  const atSide = x <= EDGE_SIZE || x >= width - EDGE_SIZE;

  if (!atTop && !atSide && y < height - EDGE_SIZE) {
    return null;
  }

  const column = x <= CORNER_SIZE ? 'left' : x >= width - CORNER_SIZE ? 'right' : null;
  const row = y <= CORNER_SIZE ? 'top' : y >= height - CORNER_SIZE ? 'bottom' : null;

  if (column && row) {
    return `${row}-${column}`;
  }
  // Nothing at the bottom edge, between its corners.
  return atTop ? 'fill' : atSide ? column : null;
}

function toPixels(rect: WindowZoneRect, area: Area): WindowRect {
  return {
    x: convertToPixels(rect.x, area.width) ?? 0,
    y: convertToPixels(rect.y, area.height) ?? 0,
    width: convertToPixels(rect.width, area.width) ?? 0,
    height: convertToPixels(rect.height, area.height) ?? 0,
  };
}

export type AreaPart = keyof typeof AREA_PARTS;

/** A part of the area, in pixels. */
export const getAreaPart = (part: AreaPart, area: Area): WindowRect =>
  toPixels(AREA_PARTS[part], area);

const contains = (rect: WindowRect, { x, y }: Point) =>
  x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;

/**
 * The zone the pointer is in, if any; where custom zones overlap, the first one listed. A pointer
 * past the edge of the area counts as on it. `hasTrigger` is `false` for a zone that answers over
 * its whole rectangle.
 */
export function findZone(
  zones: true | WindowZone[],
  pointer: Point,
  area: Area
): { zone: WindowActiveZone; hasTrigger: boolean } | null {
  const point = {
    x: clampToArea(pointer.x, area.width, 0),
    y: clampToArea(pointer.y, area.height, 0),
  };

  if (zones === true) {
    const id = getEdgeZoneId(point, area);
    return id && { zone: { id, ...getAreaPart(id, area) }, hasTrigger: true };
  }

  const match = zones.find((zone) => contains(toPixels(zone.trigger ?? zone, area), point));
  return match
    ? { zone: { id: match.id, ...toPixels(match, area) }, hasTrigger: match.trigger !== undefined }
    : null;
}
