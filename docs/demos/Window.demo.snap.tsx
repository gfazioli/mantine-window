import { Window } from '@gfazioli/mantine-window';
import { Code, SegmentedControl, Stack, Text } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useState } from 'react';

const code = `import { Window } from '@gfazioli/mantine-window';
import { Code, SegmentedControl, Stack, Text } from '@mantine/core';
import { useState } from 'react';

const GRID = 40;

function Demo() {
  const [mode, setMode] = useState('magnetic');
  const grid = mode === 'grid';

  return (
    <Stack>
      <SegmentedControl
        value={mode}
        onChange={setMode}
        data={[
          { label: 'Edges and windows', value: 'magnetic' },
          { label: \`\${GRID} px grid\`, value: 'grid' },
        ]}
      />
      <Window.Group
        snap={grid ? { grid: GRID, edges: false, windows: false } : true}
        style={{
          height: 440,
          backgroundSize: \`\${GRID}px \${GRID}px\`,
          backgroundImage: grid
            ? 'linear-gradient(var(--mantine-color-default-border) 1px, transparent 1px), linear-gradient(90deg, var(--mantine-color-default-border) 1px, transparent 1px)'
            : undefined,
        }}
      >
        <Window
          id="snap-notes"
          title="Notes"
          opened
          defaultX={40}
          defaultY={40}
          defaultWidth={280}
          defaultHeight={200}
        >
          <Text size="sm">Drag me near the edge of the area, or near the other window.</Text>
        </Window>
        <Window
          id="snap-files"
          title="Files"
          opened
          defaultX={360}
          defaultY={160}
          defaultWidth={280}
          defaultHeight={200}
        >
          <Text size="sm">
            Resize me too: the edge you pull sticks. Hold <Code>Alt</Code> to move freely.
          </Text>
        </Window>
      </Window.Group>
    </Stack>
  );
}
`;

const GRID = 40;

function Demo() {
  const [mode, setMode] = useState('magnetic');
  const grid = mode === 'grid';

  return (
    <Stack>
      <SegmentedControl
        value={mode}
        onChange={setMode}
        data={[
          { label: 'Edges and windows', value: 'magnetic' },
          { label: `${GRID} px grid`, value: 'grid' },
        ]}
      />
      <Window.Group
        snap={grid ? { grid: GRID, edges: false, windows: false } : true}
        style={{
          height: 440,
          backgroundSize: `${GRID}px ${GRID}px`,
          backgroundImage: grid
            ? 'linear-gradient(var(--mantine-color-default-border) 1px, transparent 1px), linear-gradient(90deg, var(--mantine-color-default-border) 1px, transparent 1px)'
            : undefined,
        }}
      >
        <Window
          id="snap-notes"
          title="Notes"
          opened
          defaultX={40}
          defaultY={40}
          defaultWidth={280}
          defaultHeight={200}
        >
          <Text size="sm">Drag me near the edge of the area, or near the other window.</Text>
        </Window>
        <Window
          id="snap-files"
          title="Files"
          opened
          defaultX={360}
          defaultY={160}
          defaultWidth={280}
          defaultHeight={200}
        >
          <Text size="sm">
            Resize me too: the edge you pull sticks. Hold <Code>Alt</Code> to move freely.
          </Text>
        </Window>
      </Window.Group>
    </Stack>
  );
}

export const snap: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  defaultExpanded: false,
};
