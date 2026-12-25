import type { WindowFactory } from '@gfazioli/mantine-window';
import type { StylesApiData } from '../components/styles-api.types';

export const WindowStylesApi: StylesApiData<WindowFactory> = {
  selectors: {
    root: 'Root element',
    container: 'Container wrapping the window',
    content: 'Window content area',
    header: 'Window header',
    title: 'Window title',
    closeButton: 'Close button',
    collapseButton: 'Collapse button',
    windowToolsButton: 'Window tools button',
    resizeHandleTopLeft: 'Resize handle at top left corner',
    resizeHandleTopRight: 'Resize handle at top right corner',
    resizeHandleBottomLeft: 'Resize handle at bottom left corner',
    resizeHandleBottomRight: 'Resize handle at bottom right corner',
    resizeHandleTop: 'Resize handle at top side',
    resizeHandleBottom: 'Resize handle at bottom side',
    resizeHandleLeft: 'Resize handle at left side',
    resizeHandleRight: 'Resize handle at right side',
    zonePreview:
      'Preview of the zone under the pointer during a drag. Rendered next to the root, not inside it',
  },

  vars: {
    root: {
      '--window-background': 'Background color of the window',
      '--window-radius': 'Border radius of the window',
      '--window-shadow': 'Box shadow of the window',
    },
    header: {},
    title: {},
    closeButton: {},
    collapseButton: {},
    windowToolsButton: {},
    container: {},
    content: {},
    resizeHandleTopLeft: {},
    resizeHandleTopRight: {},
    resizeHandleBottomLeft: {},
    resizeHandleBottomRight: {},
    resizeHandleTop: {},
    resizeHandleBottom: {},
    resizeHandleLeft: {},
    resizeHandleRight: {},
    zonePreview: {
      '--window-radius': 'Border radius of the preview, from the `radius` prop',
      '--window-zone-color': 'Color the fill and the border of the preview are mixed from',
    },
  },

  modifiers: [
    {
      modifier: 'data-active',
      selector: 'root',
      condition: 'The window is the active one of its `Window.Group`',
    },
    {
      modifier: 'data-zone',
      selector: 'zonePreview',
      condition: 'Id of the zone under the pointer',
    },
    {
      modifier: 'data-controls-position',
      selector: 'header',
      condition: 'Controls position: `left` or `right`',
    },
    {
      modifier: 'data-with-border',
      selector: 'root',
      condition: '`withBorder` prop is `true`',
    },
    {
      modifier: 'data-window-draggable',
      selector: 'header',
      condition: '`draggable` includes header',
    },
  ],
};
