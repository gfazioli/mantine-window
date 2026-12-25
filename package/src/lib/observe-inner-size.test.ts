import { observeInnerSize } from './observe-inner-size';

describe('observeInnerSize', () => {
  it('counts the padding, which positioned children are laid out over', () => {
    let resize: (entries: Partial<ResizeObserverEntry>[]) => void = () => {};
    const disconnect = jest.fn();
    const OriginalResizeObserver = window.ResizeObserver;
    window.ResizeObserver = class {
      constructor(callback: typeof resize) {
        resize = callback;
      }
      observe() {}
      disconnect = disconnect;
    } as unknown as typeof ResizeObserver;

    try {
      const element = document.createElement('div');
      element.style.padding = '24px 10px';
      document.body.append(element);
      const sizes: unknown[] = [];
      const stop = observeInnerSize(element, (size) => sizes.push(size));

      resize([{ contentRect: { width: 400.5, height: 300 } as DOMRectReadOnly }]);
      expect(sizes).toEqual([
        { width: 0, height: 0 },
        { width: 420.5, height: 348 },
      ]);

      stop();
      expect(disconnect).toHaveBeenCalled();
      element.remove();
    } finally {
      window.ResizeObserver = OriginalResizeObserver;
    }
  });
});
