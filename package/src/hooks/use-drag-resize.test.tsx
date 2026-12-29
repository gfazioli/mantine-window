import { act, fireEvent, render } from '@testing-library/react';
import React from 'react';
import { useDragResize, type UseDragResizeOptions } from './use-drag-resize';

let api: ReturnType<typeof useDragResize<HTMLDivElement>>;

function Box(props: UseDragResizeOptions & { children?: React.ReactNode }) {
  const { children, ...options } = props;
  api = useDragResize<HTMLDivElement>(options);
  return (
    <div
      ref={api.ref}
      data-testid="box"
      data-dragging={api.isDragging || undefined}
      data-resizing={api.isResizing || undefined}
      style={{
        position: 'fixed',
        left: api.position.x,
        top: api.position.y,
        width: api.size.width,
        height: api.size.height,
      }}
    >
      <div data-testid="grip" {...api.getDragHandleProps()}>
        grip
        {children}
      </div>
      <div data-testid="corner" {...api.getResizeHandleProps('bottomRight', { keyboard: true })} />
      <div data-testid="left" {...api.getResizeHandleProps('left')} />
    </div>
  );
}

function drag(target: HTMLElement, from: [number, number], to: [number, number]) {
  fireEvent.mouseDown(target, { clientX: from[0], clientY: from[1] });
  fireEvent.mouseMove(document, { clientX: to[0], clientY: to[1] });
  fireEvent.mouseUp(document);
}

describe('useDragResize', () => {
  it('positions and sizes an uncontrolled element from its defaults, in any unit', () => {
    const { getByTestId } = render(
      <Box defaultPosition={{ x: '10vw', y: 40 }} defaultSize={{ width: '50%', height: 200 }} />
    );
    const box = getByTestId('box');

    // jsdom's viewport is 1024 × 768.
    expect(box.style.left).toBe('102.4px');
    expect(box.style.top).toBe('40px');
    expect(box.style.width).toBe('512px');
    expect(api.boundarySize).toEqual({ width: 1024, height: 768 });
  });

  it('drags from the drag handle and moves the element when uncontrolled', () => {
    const onPositionChange = jest.fn();
    const { getByTestId } = render(
      <Box defaultPosition={{ x: 100, y: 100 }} onPositionChange={onPositionChange} />
    );

    drag(getByTestId('grip'), [100, 100], [160, 130]);

    expect(onPositionChange).toHaveBeenLastCalledWith({ x: 160, y: 130 });
    expect(getByTestId('box').style.left).toBe('160px');
    expect(getByTestId('box').style.top).toBe('130px');
  });

  it('reports isDragging during a gesture and isResizing during a pointer resize', () => {
    const { getByTestId } = render(<Box defaultPosition={{ x: 100, y: 100 }} />);
    const box = getByTestId('box');

    fireEvent.mouseDown(getByTestId('grip'), { clientX: 100, clientY: 100 });
    expect(box.getAttribute('data-dragging')).toBe('true');
    fireEvent.mouseUp(document);
    expect(box.getAttribute('data-dragging')).toBeNull();

    fireEvent.mouseDown(getByTestId('left'), { clientX: 100, clientY: 200 });
    expect(box.getAttribute('data-resizing')).toBe('true');
    expect(box.getAttribute('data-dragging')).toBeNull();
    fireEvent.mouseUp(document);
    expect(box.getAttribute('data-resizing')).toBeNull();
  });

  it('never starts a drag from an interactive child', () => {
    const onDragStart = jest.fn();
    const { getByLabelText } = render(
      <Box onDragStart={onDragStart}>
        <input aria-label="field" />
      </Box>
    );

    const notPrevented = fireEvent.mouseDown(getByLabelText('field'), { clientX: 10, clientY: 10 });

    expect(notPrevented).toBe(true);
    expect(onDragStart).not.toHaveBeenCalled();
  });

  it('locks the drag to one axis', () => {
    const onPositionChange = jest.fn();
    const { getByTestId } = render(
      <Box defaultPosition={{ x: 100, y: 100 }} axis="y" onPositionChange={onPositionChange} />
    );

    drag(getByTestId('grip'), [100, 100], [300, 180]);

    expect(onPositionChange).toHaveBeenLastCalledWith({ x: 100, y: 180 });
  });

  it('resizes from a left edge, moving the origin and keeping the right edge', () => {
    const onSizeChange = jest.fn();
    const onPositionChange = jest.fn();
    const { getByTestId } = render(
      <Box
        defaultPosition={{ x: 200, y: 100 }}
        defaultSize={{ width: 400, height: 300 }}
        onSizeChange={onSizeChange}
        onPositionChange={onPositionChange}
      />
    );

    drag(getByTestId('left'), [200, 200], [150, 200]);

    expect(onSizeChange).toHaveBeenLastCalledWith({ width: 450, height: 300 });
    expect(onPositionChange).toHaveBeenLastCalledWith({ x: 150, y: 100 });
  });

  it('marks every resize handle and makes only the keyboard one a separator', () => {
    const { getByTestId } = render(<Box defaultSize={{ width: 400, height: 300 }} />);
    const corner = getByTestId('corner');
    const left = getByTestId('left');

    expect(corner.getAttribute('data-resize-handle')).toBe('bottomRight');
    expect(left.getAttribute('data-resize-handle')).toBe('left');
    expect(corner.getAttribute('role')).toBe('separator');
    expect(corner.getAttribute('aria-label')).toBe('Resize');
    expect(left.getAttribute('role')).toBeNull();
    expect(left.getAttribute('tabindex')).toBeNull();
  });

  it('resizes from the keyboard handle and re-renders the element', () => {
    const { getByTestId } = render(
      <Box defaultPosition={{ x: 0, y: 0 }} defaultSize={{ width: 400, height: 300 }} />
    );
    const corner = getByTestId('corner');

    fireEvent.keyDown(corner, { key: 'ArrowRight', shiftKey: true });
    fireEvent.keyDown(corner, { key: 'ArrowDown' });

    expect(getByTestId('box').style.width).toBe('450px');
    expect(getByTestId('box').style.height).toBe('310px');
    expect(corner.getAttribute('aria-valuetext')).toBe('450 × 310');
  });

  it('does not move a controlled element by itself, and reports the change', () => {
    const onPositionChange = jest.fn();
    const { getByTestId } = render(
      <Box position={{ x: 100, y: 100 }} onPositionChange={onPositionChange} />
    );

    drag(getByTestId('grip'), [100, 100], [160, 130]);

    expect(onPositionChange).toHaveBeenLastCalledWith({ x: 160, y: 130 });
    expect(getByTestId('box').style.left).toBe('100px');
  });

  it('moves and resizes from code with setPosition / setSize', () => {
    const { getByTestId } = render(<Box />);

    act(() => {
      api.setPosition({ x: 30, y: 40 });
      api.setSize({ width: 320, height: 240 });
    });

    const box = getByTestId('box');
    expect(box.style.left).toBe('30px');
    expect(box.style.top).toBe('40px');
    expect(box.style.width).toBe('320px');
    expect(box.style.height).toBe('240px');
  });

  it('reports an unmeasured parent boundary as 0', () => {
    // jsdom has no layout, so an element never has an offsetParent.
    render(<Box boundary="parent" />);
    expect(api.boundarySize).toEqual({ width: 0, height: 0 });
  });
});

describe('useDragResize keepInBounds', () => {
  it('moves an element that starts outside the viewport back inside, and shrinks one larger than it', () => {
    const { getByTestId } = render(
      <Box defaultPosition={{ x: 900, y: 0 }} defaultSize={{ width: 2000, height: 200 }} />
    );
    const box = getByTestId('box');

    // jsdom's viewport is 1024 × 768.
    expect(box.style.width).toBe('1024px');
    expect(box.style.left).toBe('0px');
  });

  it('leaves it where it is with keepInBounds: false', () => {
    const { getByTestId } = render(
      <Box
        keepInBounds={false}
        defaultPosition={{ x: 900, y: 0 }}
        defaultSize={{ width: 400, height: 200 }}
      />
    );

    expect(getByTestId('box').style.left).toBe('900px');
  });

  it('fits to the boundary, not to dragBounds, so a layout keeps its place when the element resizes', () => {
    const observed: (() => void)[] = [];
    const OriginalResizeObserver = window.ResizeObserver;
    window.ResizeObserver = class {
      constructor(callback: () => void) {
        observed.push(callback);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;

    try {
      const { getByTestId } = render(
        <Box defaultPosition={{ x: 100, y: 100 }} dragBounds={{ minX: 50 }} />
      );

      // A snap-left layout: x = 0 and half the viewport, from code.
      act(() => {
        api.setPosition({ x: 0, y: 0 });
        api.setSize({ width: 512, height: 768 });
      });
      act(() => observed.forEach((callback) => callback()));

      expect(getByTestId('box').style.left).toBe('0px');
    } finally {
      window.ResizeObserver = OriginalResizeObserver;
    }
  });
});

describe('useDragResize snapping', () => {
  const box = { defaultPosition: { x: 100, y: 100 }, defaultSize: { width: 300, height: 200 } };

  it('moves freely by default', () => {
    const { getByTestId } = render(<Box {...box} />);
    drag(getByTestId('grip'), [150, 110], [55, 14]);
    expect(api.position).toEqual({ x: 5, y: 4 });
  });

  it('sticks to the viewport and to snapTargets, read once per gesture', () => {
    const snapTargets = jest.fn(() => [{ x: 500, y: 400, width: 200, height: 100 }]);
    const { getByTestId } = render(<Box {...box} snap snapTargets={snapTargets} />);

    fireEvent.mouseDown(getByTestId('grip'), { clientX: 150, clientY: 110 });
    fireEvent.mouseMove(document, { clientX: 55, clientY: 14 });
    expect(api.position).toEqual({ x: 0, y: 0 });
    // The right edge at 503, the bottom one at 396.
    fireEvent.mouseMove(document, { clientX: 253, clientY: 206 });
    expect(api.position).toEqual({ x: 200, y: 200 });
    fireEvent.mouseUp(document);
    expect(snapTargets).toHaveBeenCalledTimes(1);

    // The others may have moved since.
    snapTargets.mockReturnValue([{ x: 0, y: 700, width: 104, height: 10 }]);
    drag(getByTestId('grip'), [250, 210], [153, 210]);
    expect(api.position).toEqual({ x: 104, y: 200 });
  });

  it('reports a change only when there is one', () => {
    const onPositionChange = jest.fn();
    const onSizeChange = jest.fn();
    const { getByTestId } = render(
      <Box {...box} snap={{ grid: 50 }} {...{ onPositionChange, onSizeChange }} />
    );

    fireEvent.mouseDown(getByTestId('grip'), { clientX: 150, clientY: 110 });
    for (const clientX of [160, 170, 190, 195, 190, 160]) {
      fireEvent.mouseMove(document, { clientX, clientY: 110 });
    }
    fireEvent.mouseUp(document);
    // On the step at 150, and back on the one at 100.
    expect(onPositionChange.mock.calls).toEqual([[{ x: 150, y: 100 }], [{ x: 100, y: 100 }]]);
    expect(onSizeChange).not.toHaveBeenCalled();
  });

  it.each([
    ['snap', { snap: { grid: 40 } }, 100],
    ['zones', { zones: true }, 100],
    ['neither', {}, 102],
  ])('a click whose pointer slips by two pixels, with %s', (_, options, x) => {
    const { getByTestId } = render(<Box {...box} {...options} />);
    fireEvent.mouseDown(getByTestId('grip'), { clientX: 150, clientY: 110 });
    fireEvent.mouseMove(document, { clientX: 152, clientY: 110 });
    expect(api.position).toEqual({ x, y: 100 });
    fireEvent.mouseMove(document, { clientX: 190, clientY: 110 });
    expect(api.position.x).toBeGreaterThan(110);
    fireEvent.mouseUp(document);
  });

  it('goes back to where it sticks after a setPosition in the middle of the drag', () => {
    const { getByTestId } = render(<Box {...box} snap={{ grid: 50 }} />);
    fireEvent.mouseDown(getByTestId('grip'), { clientX: 150, clientY: 110 });
    fireEvent.mouseMove(document, { clientX: 248, clientY: 110 });
    expect(api.position.x).toBe(200);
    act(() => api.setPosition({ x: 300, y: 100 }));
    fireEvent.mouseMove(document, { clientX: 249, clientY: 110 });
    expect(api.position.x).toBe(200);
    fireEvent.mouseUp(document);
  });

  it('gives its rectangle for the snapTargets of another element', () => {
    const { getByTestId } = render(<Box {...box} />);
    expect(api.getRect()).toEqual({ x: 100, y: 100, width: 300, height: 200 });
    drag(getByTestId('grip'), [150, 110], [190, 130]);
    expect(api.getRect()).toEqual({ x: 140, y: 120, width: 300, height: 200 });

    // As rendered, once there is a layout: a collapsed window is as tall as its header.
    Object.defineProperty(getByTestId('box'), 'offsetHeight', { value: 40 });
    expect(api.getRect()).toEqual({ x: 140, y: 120, width: 300, height: 40 });
  });

  it('is suspended while Alt is held, in the middle of the gesture', () => {
    const { getByTestId } = render(<Box {...box} snap />);
    fireEvent.mouseDown(getByTestId('grip'), { clientX: 150, clientY: 110 });
    fireEvent.mouseMove(document, { clientX: 55, clientY: 110 });
    expect(api.position.x).toBe(0);
    fireEvent.mouseMove(document, { clientX: 55, clientY: 110, altKey: true });
    expect(api.position.x).toBe(5);
    fireEvent.mouseMove(document, { clientX: 55, clientY: 110 });
    expect(api.position.x).toBe(0);
    fireEvent.mouseUp(document);
  });

  it('leaves the locked axis alone', () => {
    const { getByTestId } = render(
      <Box {...box} defaultPosition={{ x: 100, y: 5 }} snap axis="x" />
    );
    drag(getByTestId('grip'), [150, 10], [56, 40]);
    expect(api.position).toEqual({ x: 0, y: 5 });
  });

  it('rounds the resized edge to the grid, within the max size', () => {
    const { getByTestId } = render(<Box {...box} snap={{ grid: 50 }} maxWidth={420} />);
    drag(getByTestId('corner'), [400, 300], [433, 322]);
    expect(api.size).toEqual({ width: 350, height: 200 });
    drag(getByTestId('corner'), [450, 300], [560, 330]);
    expect(api.size).toEqual({ width: 420, height: 250 });
  });

  it('takes the position back with an edge that returns to where it started', () => {
    const { getByTestId } = render(<Box {...box} snap={{ grid: 50 }} />);
    fireEvent.mouseDown(getByTestId('left'), { clientX: 100, clientY: 150 });
    fireEvent.mouseMove(document, { clientX: 48, clientY: 150 });
    expect([api.position.x, api.size.width]).toEqual([50, 350]);
    fireEvent.mouseMove(document, { clientX: 98, clientY: 150 });
    expect([api.position.x, api.size.width]).toEqual([100, 300]);
    fireEvent.mouseUp(document);
  });

  it('keeps the keyboard steps, whatever the grid', () => {
    const { getByTestId } = render(<Box {...box} snap={{ grid: 50 }} />);
    fireEvent.keyDown(getByTestId('corner'), { key: 'ArrowRight' });
    expect(api.size.width).toBe(310);
  });
});

describe('useDragResize zones', () => {
  const box = { defaultPosition: { x: 100, y: 100 }, defaultSize: { width: 300, height: 200 } };
  const columns = [
    { id: 'one', x: 0, y: 0, width: '50%', height: '100%' },
    { id: 'two', x: '50%', y: 0, width: '50%', height: '100%' },
  ];

  const press = (target: HTMLElement, clientX: number, clientY: number) =>
    fireEvent.mouseDown(target, { clientX, clientY });
  const move = (clientX: number, clientY: number, altKey = false) =>
    fireEvent.mouseMove(document, { clientX, clientY, altKey });

  it('exposes the zone under the pointer, and none with Alt held or once dropped', () => {
    const onZoneDrop = jest.fn();
    const { getByTestId } = render(<Box {...box} zones onZoneDrop={onZoneDrop} />);
    press(getByTestId('grip'), 150, 110);
    expect(api.activeZone).toBeNull();
    move(1020, 400);
    expect(api.activeZone).toEqual({ id: 'right', x: 512, y: 0, width: 512, height: 768 });
    move(1020, 401, true);
    expect(api.activeZone).toBeNull();
    fireEvent.mouseUp(document);
    expect(onZoneDrop).not.toHaveBeenCalled();
    expect(api.size).toEqual({ width: 300, height: 200 });
  });

  it('keeps a size of the user made with the keyboard too', () => {
    const { getByTestId } = render(<Box {...box} minWidth={300} minHeight={768} zones />);
    drag(getByTestId('grip'), [150, 110], [2, 400]);
    expect(api.size).toEqual({ width: 512, height: 768 });
    // Home is the minimum: as wide as it was before the zone, and as tall as the zone.
    fireEvent.keyDown(getByTestId('corner'), { key: 'Home' });
    expect(api.size).toEqual({ width: 300, height: 768 });
    act(() => api.setSize({ width: 512, height: 768 }));
    drag(getByTestId('grip'), [100, 10], [200, 100]);
    expect(api.size).toEqual({ width: 512, height: 768 });
  });

  it('takes no zone when they are turned off with the preview on', () => {
    const onZoneDrop = jest.fn();
    const ui = (zones: boolean) => <Box {...box} zones={zones} onZoneDrop={onZoneDrop} />;
    const { getByTestId, rerender } = render(ui(true));
    press(getByTestId('grip'), 150, 110);
    move(2, 400);
    expect(api.activeZone?.id).toBe('left');
    rerender(ui(false));
    expect(api.activeZone).toBeNull();
    fireEvent.mouseUp(document);
    expect(onZoneDrop).not.toHaveBeenCalled();
    expect(api.size).toEqual({ width: 300, height: 200 });
  });

  it('keeps a size of the user, even with one side back to what it was before the zone', () => {
    const { getByTestId } = render(<Box {...box} zones />);
    drag(getByTestId('grip'), [150, 110], [2, 400]);
    expect(api.size).toEqual({ width: 512, height: 768 });
    drag(getByTestId('corner'), [512, 768], [512, 200]);
    expect(api.size).toEqual({ width: 512, height: 200 });
    drag(getByTestId('grip'), [100, 10], [200, 100]);
    expect(api.size).toEqual({ width: 512, height: 200 });
  });

  it('does not answer to a drag that starts in a trigger, until the pointer has left it', () => {
    const { getByTestId } = render(<Box {...box} defaultPosition={{ x: 300, y: 0 }} zones />);
    press(getByTestId('grip'), 400, 8);
    move(500, 8);
    expect(api.activeZone).toBeNull();
    move(500, 60);
    move(500, 8);
    expect(api.activeZone?.id).toBe('fill');
    fireEvent.mouseUp(document);
  });

  it('takes a custom zone only once the pointer has travelled', () => {
    const { getByTestId } = render(<Box {...box} zones={columns} />);
    press(getByTestId('grip'), 150, 110);
    move(152, 111);
    fireEvent.mouseUp(document);
    expect(api.size).toEqual({ width: 300, height: 200 });

    press(getByTestId('grip'), 150, 110);
    move(160, 111);
    fireEvent.mouseUp(document);
    expect(api.position).toEqual({ x: 0, y: 0 });
    expect(api.size).toEqual({ width: 512, height: 768 });
  });

  it('gives the first size back after going from one zone to another', () => {
    const { getByTestId } = render(<Box {...box} zones={columns} />);
    drag(getByTestId('grip'), [150, 110], [200, 300]);
    drag(getByTestId('grip'), [150, 10], [900, 300]);
    expect(api.position.x).toBe(512);
    press(getByTestId('grip'), 600, 10);
    move(400, 300, true);
    fireEvent.mouseUp(document);
    expect(api.size).toEqual({ width: 300, height: 200 });
  });

  it('keeps the size once the user has resized the element in its zone', () => {
    const { getByTestId } = render(<Box {...box} zones />);
    drag(getByTestId('grip'), [150, 110], [2, 400]);
    expect(api.size.width).toBe(512);
    drag(getByTestId('corner'), [512, 768], [612, 768]);
    drag(getByTestId('grip'), [150, 10], [300, 300]);
    expect(api.size.width).toBe(612);
  });

  it('gives the size back when one side is controlled and kept its own in the zone', () => {
    function PinnedWidth() {
      const [height, setHeight] = React.useState(200);
      return (
        <Box
          defaultPosition={{ x: 300, y: 300 }}
          size={{ width: 300, height }}
          onSizeChange={(size) => setHeight(size.height as number)}
          zones
        />
      );
    }
    const { getByTestId } = render(<PinnedWidth />);
    drag(getByTestId('grip'), [350, 310], [2, 400]);
    expect(api.size).toEqual({ width: 300, height: 768 });
    drag(getByTestId('grip'), [50, 10], [400, 300]);
    expect(api.size).toEqual({ width: 300, height: 200 });
  });

  it("gives a size back once: the next one is the user's", () => {
    const { getByTestId } = render(
      <Box defaultPosition={{ x: 300, y: 300 }} defaultSize={{ width: 300, height: 200 }} zones />
    );
    drag(getByTestId('grip'), [350, 310], [2, 400]);
    drag(getByTestId('grip'), [50, 10], [400, 300]);
    expect(api.size).toEqual({ width: 300, height: 200 });

    // As a layout of the tools menu does: the size of the zone, without the zone.
    act(() => api.setSize({ width: 512, height: 768 }));
    drag(getByTestId('grip'), [400, 10], [420, 20]);
    expect(api.size).toEqual({ width: 512, height: 768 });
  });

  it('counts Alt at once, pressed or released with the pointer still', () => {
    const { getByTestId } = render(
      <Box defaultPosition={{ x: 300, y: 300 }} defaultSize={{ width: 300, height: 200 }} zones />
    );
    fireEvent.mouseDown(getByTestId('grip'), { clientX: 350, clientY: 310 });
    fireEvent.mouseMove(document, { clientX: 2, clientY: 400 });
    expect(api.activeZone?.id).toBe('left');
    fireEvent.keyDown(document, { key: 'Alt' });
    expect(api.activeZone).toBeNull();
    fireEvent.keyUp(document, { key: 'Alt' });
    expect(api.activeZone?.id).toBe('left');
    // Prevented, or Windows opens the browser's menu; outside a gesture the key is not ours.
    expect(fireEvent.keyDown(document, { key: 'Alt' })).toBe(false);
    fireEvent.mouseUp(document, { altKey: true });
    expect(api.size).toEqual({ width: 300, height: 200 });
    expect(fireEvent.keyDown(document, { key: 'Alt' })).toBe(true);

    // Not a move of its own before the first of a gesture: there is none to repeat.
    act(() => api.setPosition({ x: 500, y: 300 }));
    fireEvent.mouseDown(getByTestId('grip'), { clientX: 550, clientY: 310 });
    fireEvent.keyDown(document, { key: 'Alt' });
    fireEvent.mouseUp(document);
    expect(api.position).toEqual({ x: 500, y: 300 });
  });

  it('drops in no zone when the system takes the touch over, or the element unmounts', () => {
    const onZoneDrop = jest.fn();
    const onDragEnd = jest.fn();
    const { getByTestId, unmount } = render(
      <Box {...box} zones onZoneDrop={onZoneDrop} onDragEnd={onDragEnd} />
    );
    const touch = (clientX: number, clientY: number) => {
      const point = { identifier: 1, target: getByTestId('grip'), clientX, clientY };
      return { touches: [point], changedTouches: [point] };
    };

    fireEvent.touchStart(getByTestId('grip'), touch(150, 110));
    fireEvent.touchMove(document, touch(2, 400));
    expect(api.activeZone?.id).toBe('left');
    fireEvent.touchCancel(document, touch(2, 400));
    expect(api.activeZone).toBeNull();
    expect(onDragEnd).toHaveBeenCalledTimes(1);

    // Away from where the touch ended: a press there would be the mouse event emulated from it.
    press(getByTestId('grip'), 300, 400);
    move(2, 400);
    unmount();
    expect(onDragEnd).toHaveBeenCalledTimes(2);
    expect(onZoneDrop).not.toHaveBeenCalled();
  });

  it('is off while an axis is locked', () => {
    const { getByTestId } = render(<Box {...box} zones axis="x" />);
    press(getByTestId('grip'), 150, 110);
    move(2, 400);
    expect(api.activeZone).toBeNull();
    fireEvent.mouseUp(document);
  });
});

describe('useDragResize in a container', () => {
  const box = { defaultPosition: { x: 100, y: 100 }, defaultSize: { width: 300, height: 200 } };

  // 800 × 600, with a border of 2px, 200px from the left of the screen and 300px from the top,
  // and its content scrolled by 40px, and by 10px sideways.
  const origin = { left: 200, top: 300 };
  const parent = document.createElement('div');
  parent.getBoundingClientRect = () => ({ ...origin }) as DOMRect;
  for (const [key, value] of Object.entries({
    clientWidth: 800,
    clientHeight: 600,
    clientLeft: 2,
    clientTop: 2,
  })) {
    Object.defineProperty(parent, key, { value });
  }
  let offsetParent: jest.SpyInstance;

  beforeEach(() => {
    Object.assign(origin, { left: 200, top: 300 });
    parent.scrollTop = 40;
    parent.scrollLeft = 10;
    offsetParent = jest.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(parent);
  });
  afterEach(() => offsetParent.mockRestore());

  const move = (clientX: number, clientY: number) =>
    fireEvent.mouseMove(document, { clientX, clientY });

  it('takes the zone under the pointer, and stays under it when it gives the size back', () => {
    const { getByTestId } = render(<Box {...box} boundary="parent" zones />);
    drag(getByTestId('grip'), [350, 410], [205, 600]);
    expect(api.size).toEqual({ width: 400, height: 600 });

    // Pressed 200px along a bar of 400 and 10px down: half of the 300 it goes back to.
    fireEvent.mouseDown(getByTestId('grip'), { clientX: 392, clientY: 272 });
    move(492, 372);
    expect(api.size).toEqual({ width: 300, height: 200 });
    expect(api.position).toEqual({ x: 150, y: 100 });
    fireEvent.mouseUp(document);

    // The top edge of the content is 40px above the visible one.
    fireEvent.mouseDown(getByTestId('grip'), { clientX: 402, clientY: 372 });
    move(600, 266);
    expect(api.activeZone?.id).toBe('fill');
    fireEvent.mouseUp(document);
  });

  it('stays under the pointer when the page or the container scrolls during a drag', () => {
    const { getByTestId } = render(<Box {...box} boundary="parent" />);
    fireEvent.mouseDown(getByTestId('grip'), { clientX: 350, clientY: 410 });
    move(360, 410);
    expect(api.position).toEqual({ x: 110, y: 100 });
    // At once, with the pointer still.
    origin.top -= 80;
    fireEvent.wheel(document);
    fireEvent.scroll(document);
    expect(api.position).toEqual({ x: 110, y: 180 });
    parent.scrollTop += 30;
    fireEvent.scroll(getByTestId('box'));
    expect(api.position).toEqual({ x: 110, y: 210 });
    move(362, 410);
    expect(api.position).toEqual({ x: 112, y: 210 });
    fireEvent.mouseUp(document);

    origin.top -= 50;
    fireEvent.wheel(document);
    fireEvent.scroll(document);
    expect(api.position).toEqual({ x: 112, y: 210 });
  });

  it('absorbs a non-wheel scroll into the grab so the next move does not jump', () => {
    const now = jest.spyOn(Date, 'now');
    const { getByTestId } = render(<Box {...box} boundary="parent" />);
    fireEvent.mouseDown(getByTestId('grip'), { clientX: 350, clientY: 410 });
    move(360, 410);
    expect(api.position).toEqual({ x: 110, y: 100 });
    fireEvent.wheel(document);
    now.mockReturnValue(Date.now() + 5000);
    // The window shortened the scrollable area; the browser clamped scrollTop.
    parent.scrollTop -= 30;
    fireEvent.scroll(document);
    // Still under the pointer: the grab took the scroll delta.
    expect(api.position).toEqual({ x: 110, y: 100 });
    move(361, 410);
    expect(api.position).toEqual({ x: 111, y: 100 });
    fireEvent.mouseUp(document);
    now.mockRestore();
  });

  it('does not take a page that scrolls under a click for a drag', () => {
    const { getByTestId } = render(<Box {...box} boundary="parent" zones />);
    drag(getByTestId('grip'), [350, 410], [205, 600]);
    expect(api.size).toEqual({ width: 400, height: 600 });
    fireEvent.mouseDown(getByTestId('grip'), { clientX: 402, clientY: 272 });
    origin.top -= 30;
    move(403, 272);
    fireEvent.mouseUp(document);
    expect(api.size).toEqual({ width: 400, height: 600 });
    expect(api.position).toEqual({ x: 0, y: 0 });
  });

  it('measures the point under the pointer from inside the border, scrolled both ways', () => {
    const half = { width: '50%', height: '50%' };
    const zones = [
      { id: 'before', x: 0, y: 0, ...half },
      { id: 'after', x: '50%', y: '50%', ...half },
    ];
    const { getByTestId } = render(<Box {...box} boundary="parent" zones={zones} />);
    fireEvent.mouseDown(getByTestId('grip'), { clientX: 350, clientY: 410 });
    // 200 + 2 - 10 + 400, and 300 + 2 - 40 + 300: the middle of the area.
    move(591, 561);
    expect(api.activeZone?.id).toBe('before');
    move(593, 563);
    expect(api.activeZone?.id).toBe('after');
    fireEvent.mouseUp(document);
  });

  it('measures nothing while no gesture is on', () => {
    render(<Box {...box} boundary="parent" zones snap />);
    const measure = jest.spyOn(parent, 'getBoundingClientRect');
    move(500, 500);
    move(510, 500);
    fireEvent.scroll(document);
    expect(measure).not.toHaveBeenCalled();
    measure.mockRestore();
  });

  it('keeps a resized edge under the pointer when the page scrolls', () => {
    const { getByTestId } = render(<Box {...box} boundary="parent" />);
    fireEvent.mouseDown(getByTestId('corner'), { clientX: 602, clientY: 562 });
    origin.top -= 80;
    move(612, 562);
    expect(api.size).toEqual({ width: 310, height: 280 });
    fireEvent.mouseUp(document);
  });
});
