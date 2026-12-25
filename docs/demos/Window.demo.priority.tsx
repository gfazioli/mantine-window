import { Window, type WindowGroupContextValue } from '@gfazioli/mantine-window';
import { Button, Group, Stack, Text } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useRef } from 'react';
import classes from './Window.demo.priority.module.css';

const code = `import { Window, type WindowGroupContextValue } from '@gfazioli/mantine-window';
import { Button, Group, Stack, Text } from '@mantine/core';
import { useRef } from 'react';
import classes from './Demo.module.css';

const classNames = {
  root: classes.root,
  title: classes.title,
  closeButton: classes.control,
  collapseButton: classes.control,
  windowToolsButton: classes.control,
};

function Demo() {
  const groupRef = useRef<WindowGroupContextValue>(null);

  const sendActiveToBack = () => {
    const group = groupRef.current;
    if (group?.activeWindow) {
      group.sendToBack(group.activeWindow);
    }
  };

  return (
    <Stack>
      <Group>
        <Button variant="default" onClick={sendActiveToBack}>
          Send the active window to back
        </Button>
      </Group>
      <Window.Group groupRef={groupRef} style={{ height: 420 }}>
        <Window
          id="priority-tools"
          title="Tools"
          priority={1}
          opened
          withToolsButton={false}
          resizable="none"
          defaultX={250}
          defaultY={90}
          defaultWidth={180}
          defaultHeight={170}
          minWidth={180}
          classNames={classNames}
        >
          <Text size="sm">I stay on top, whichever document you click.</Text>
        </Window>
        <Window
          id="priority-one"
          title="Document 1"
          opened
          defaultX={20}
          defaultY={20}
          defaultWidth={320}
          defaultHeight={240}
          classNames={classNames}
        >
          <Text size="sm">Click me: I go above the other document, and under the tools.</Text>
        </Window>
        <Window
          id="priority-two"
          title="Document 2"
          opened
          defaultX={300}
          defaultY={140}
          defaultWidth={320}
          defaultHeight={240}
          classNames={classNames}
        >
          <Text size="sm">The active window keeps its colors, the others go gray.</Text>
        </Window>
      </Window.Group>
    </Stack>
  );
}
`;

const cssCode = `/* The window in use carries data-active: only the others change. */
.root:not([data-active]) {
  box-shadow: var(--mantine-shadow-xs);

  @mixin light {
    background: var(--mantine-color-gray-0);
  }

  @mixin dark {
    background: var(--mantine-color-dark-7);
  }

  .title {
    @mixin light {
      color: color-mix(in srgb, var(--mantine-color-gray-7) 60%, var(--mantine-color-gray-6));
    }

    @mixin dark {
      color: color-mix(in srgb, var(--mantine-color-dark-1) 60%, var(--mantine-color-dark-2));
    }
  }

  .control:not(:hover, :focus-visible) {
    @mixin light {
      background: var(--mantine-color-gray-6);
    }

    @mixin dark {
      background: var(--mantine-color-dark-2);
    }
  }
}
`;

const classNames = {
  root: classes.root,
  title: classes.title,
  closeButton: classes.control,
  collapseButton: classes.control,
  windowToolsButton: classes.control,
};

function Demo() {
  const groupRef = useRef<WindowGroupContextValue>(null);

  const sendActiveToBack = () => {
    const group = groupRef.current;
    if (group?.activeWindow) {
      group.sendToBack(group.activeWindow);
    }
  };

  return (
    <Stack>
      <Group>
        <Button variant="default" onClick={sendActiveToBack}>
          Send the active window to back
        </Button>
      </Group>
      <Window.Group groupRef={groupRef} style={{ height: 420 }}>
        <Window
          id="priority-tools"
          title="Tools"
          priority={1}
          opened
          withToolsButton={false}
          resizable="none"
          defaultX={250}
          defaultY={90}
          defaultWidth={180}
          defaultHeight={170}
          minWidth={180}
          classNames={classNames}
        >
          <Text size="sm">I stay on top, whichever document you click.</Text>
        </Window>
        <Window
          id="priority-one"
          title="Document 1"
          opened
          defaultX={20}
          defaultY={20}
          defaultWidth={320}
          defaultHeight={240}
          classNames={classNames}
        >
          <Text size="sm">Click me: I go above the other document, and under the tools.</Text>
        </Window>
        <Window
          id="priority-two"
          title="Document 2"
          opened
          defaultX={300}
          defaultY={140}
          defaultWidth={320}
          defaultHeight={240}
          classNames={classNames}
        >
          <Text size="sm">The active window keeps its colors, the others go gray.</Text>
        </Window>
      </Window.Group>
    </Stack>
  );
}

export const priority: MantineDemo = {
  type: 'code',
  component: Demo,
  code: [
    { fileName: 'Demo.tsx', code, language: 'tsx' },
    { fileName: 'Demo.module.css', code: cssCode, language: 'scss' },
  ],
  defaultExpanded: false,
};
