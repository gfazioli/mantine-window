/**
 * Calls back with the size of the area an element gives its absolutely positioned children, now
 * and whenever it changes: its padding included, its borders and scrollbars not. Returns the
 * function that stops it.
 */
export function observeInnerSize(
  element: HTMLElement,
  onChange: (size: { width: number; height: number }) => void
): () => void {
  // At once, to avoid a flicker; the observer then gives the same size to the fraction of a pixel.
  onChange({ width: element.clientWidth, height: element.clientHeight });

  const observer = new ResizeObserver(([entry]) => {
    if (entry) {
      const { paddingTop, paddingRight, paddingBottom, paddingLeft } = getComputedStyle(element);
      const sum = (...values: string[]) =>
        values.reduce((total, value) => total + (parseFloat(value) || 0), 0);

      onChange({
        width: entry.contentRect.width + sum(paddingLeft, paddingRight),
        height: entry.contentRect.height + sum(paddingTop, paddingBottom),
      });
    }
  });
  observer.observe(element);
  return () => observer.disconnect();
}
