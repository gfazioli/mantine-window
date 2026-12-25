import { Window } from '@gfazioli/mantine-window';
import { Box, Code, Stack, Text } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useState } from 'react';

const code = `import { Window } from '@gfazioli/mantine-window';
import { Box, Code, Stack, Text } from '@mantine/core';
import { useState } from 'react';

function Demo() {
  const [zone, setZone] = useState<string | null>(null);

  return (
    <Stack>
      <Text size="sm">
        Last zone: <Code>{zone ?? 'none yet'}</Code>
      </Text>
      <Box pos="relative" h={440}>
        <Window
          title="Drag me to an edge"
          opened
          zones
          onZoneDrop={setZone}
          withinPortal={false}
          defaultX="25%"
          defaultY={100}
          defaultWidth={320}
          defaultHeight={220}
        >
          <Text size="sm">
            Take the pointer to the left or right edge for a half, to a corner for a quarter, to the
            top for the whole area. Then drag the window away: its size comes back.
          </Text>
        </Window>
      </Box>
    </Stack>
  );
}
`;

function Demo() {
  const [zone, setZone] = useState<string | null>(null);

  return (
    <Stack>
      <Text size="sm">
        Last zone: <Code>{zone ?? 'none yet'}</Code>
      </Text>
      <Box pos="relative" h={440}>
        <Window
          title="Drag me to an edge"
          opened
          zones
          onZoneDrop={setZone}
          withinPortal={false}
          defaultX="25%"
          defaultY={100}
          defaultWidth={320}
          defaultHeight={220}
        >
          <Text size="sm">
            Take the pointer to the left or right edge for a half, to a corner for a quarter, to the
            top for the whole area. Then drag the window away: its size comes back.
          </Text>
        </Window>
      </Box>
    </Stack>
  );
}

export const zones: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  defaultExpanded: false,
};
