import { useMounted, useViewportSize } from '@mantine/hooks';
import { useEffect, useState } from 'react';
import { observeInnerSize } from '../lib/observe-inner-size';

export interface UseWindowDimensionsOptions {
  withinPortal?: boolean;
  /** The mounted element, or `null` while it is not rendered. */
  element: HTMLElement | null;
}

const UNMEASURED = { width: 0, height: 0 };

export function useWindowDimensions(options: UseWindowDimensionsOptions) {
  const { withinPortal = true, element } = options;

  // Use Mantine's useMounted hook to detect client-side mount (SSR-safe)
  const isMounted = useMounted();

  // Track viewport dimensions using Mantine's hook
  const viewportDimensions = useViewportSize();

  // Track the positioned parent with a ResizeObserver when not in portal mode
  const [containerDimensions, setContainerDimensions] = useState(UNMEASURED);

  useEffect(() => {
    const parent = element?.offsetParent;

    if (withinPortal || !(parent instanceof HTMLElement)) {
      setContainerDimensions(UNMEASURED);
      return undefined;
    }

    return observeInnerSize(parent, setContainerDimensions);
  }, [withinPortal, element]);

  return {
    isMounted,
    viewportDimensions,
    containerDimensions,
  };
}
