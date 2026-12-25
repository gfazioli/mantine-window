import { findZone, getAreaPart, type WindowZone } from './zones';

const area = { width: 1000, height: 600 };
const idAt = (zones: true | WindowZone[], x: number, y: number) =>
  findZone(zones, { x, y }, area)?.zone.id ?? null;

describe('findZone', () => {
  it.each([
    [5, 300, 'left'],
    [995, 300, 'right'],
    [500, 5, 'fill'],
    [5, 5, 'top-left'],
    [40, 5, 'top-left'],
    [5, 40, 'top-left'],
    [995, 5, 'top-right'],
    [5, 595, 'bottom-left'],
    [960, 598, 'bottom-right'],
    // The bottom edge has no zone of its own, and neither has the inside of a corner.
    [500, 599, null],
    [30, 30, null],
    [500, 300, null],
    // Past the edge counts as on it.
    [-200, 300, 'left'],
    [1400, -90, 'top-right'],
  ])('answers with the built-in zone at %i, %i: %s', (x, y, id) => {
    expect(idAt(true, x, y)).toBe(id);
  });

  it('gives the rectangles of the built-in zones', () => {
    const zoneAt = (x: number, y: number) => findZone(true, { x, y }, area)?.zone;
    expect(zoneAt(999, 300)).toEqual({ id: 'right', x: 500, y: 0, width: 500, height: 600 });
    expect(zoneAt(999, 599)).toEqual({
      id: 'bottom-right',
      x: 500,
      y: 300,
      width: 500,
      height: 300,
    });
    expect(zoneAt(500, 0)).toEqual({ id: 'fill', x: 0, y: 0, width: 1000, height: 600 });
  });

  it('converts custom zones, and answers over the whole rectangle without a trigger', () => {
    const zones: WindowZone[] = [
      { id: 'side', x: 0, y: 0, width: '25%', height: '100%' },
      { id: 'main', x: '25%', y: 50, width: '50vw', height: '50%' },
    ];
    expect(findZone(zones, { x: 100, y: 500 }, area)).toEqual({
      zone: { id: 'side', x: 0, y: 0, width: 250, height: 600 },
      hasTrigger: false,
    });
    // jsdom's viewport is 1024 wide.
    expect(findZone(zones, { x: 300, y: 60 }, area)?.zone).toEqual({
      id: 'main',
      x: 250,
      y: 50,
      width: 512,
      height: 300,
    });
    expect(idAt(zones, 900, 60)).toBeNull();
  });

  it('answers only in the trigger when there is one, and the first zone listed wins', () => {
    const trigger = { x: '40%', y: 0, width: '20%', height: 30 };
    const zones: WindowZone[] = [
      { id: 'top', x: 0, y: 0, width: '100%', height: '50%', trigger },
      { id: 'all', x: 0, y: 0, width: '100%', height: '100%' },
    ];
    expect(findZone(zones, { x: 500, y: 10 }, area)).toEqual({
      zone: { id: 'top', x: 0, y: 0, width: 1000, height: 300 },
      hasTrigger: true,
    });
    expect(idAt(zones, 100, 10)).toBe('all');
  });
});

describe('getAreaPart', () => {
  it.each([
    ['left', { x: 0, y: 0, width: 500, height: 600 }],
    ['right', { x: 500, y: 0, width: 500, height: 600 }],
    ['top', { x: 0, y: 0, width: 1000, height: 300 }],
    ['bottom', { x: 0, y: 300, width: 1000, height: 300 }],
    ['fill', { x: 0, y: 0, width: 1000, height: 600 }],
  ] as const)('%s', (part, rect) => {
    expect(getAreaPart(part, area)).toEqual(rect);
  });
});
