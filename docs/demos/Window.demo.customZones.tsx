import { Window, type WindowZone } from '@gfazioli/mantine-window';
import { Box, Text } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';

const code = `import { Window, type WindowZone } from '@gfazioli/mantine-window';
import { Box, Text } from '@mantine/core';

const zones: WindowZone[] = [
  { id: 'inbox', x: 0, y: 0, width: '30%', height: '100%' },
  { id: 'editor', x: '30%', y: 0, width: '70%', height: '65%' },
  { id: 'terminal', x: '30%', y: '65%', width: '70%', height: '35%' },
];

function Demo() {
  return (
    <Window.Group zones={zones} style={{ height: 480 }}>
      {zones.map(({ id, x, y, width, height }) => (
        <Box
          key={id}
          p="xs"
          style={{
            position: 'absolute',
            left: x,
            top: y,
            width,
            height,
            border: '1px dashed var(--mantine-color-default-border)',
          }}
        >
          <Text size="xs" c="dimmed">
            {id}
          </Text>
        </Box>
      ))}

      <Window
        id="zones-mail"
        title="Mail"
        opened
        defaultX={60}
        defaultY={60}
        defaultWidth={260}
        defaultHeight={180}
      >
        <Text size="sm">Drop me anywhere: I take the zone under the pointer.</Text>
      </Window>
      <Window
        id="zones-draft"
        title="Draft"
        opened
        defaultX={360}
        defaultY={200}
        defaultWidth={260}
        defaultHeight={180}
      >
        <Text size="sm">Hold Alt while you drop to stay where you are.</Text>
      </Window>
    </Window.Group>
  );
}
`;

const zones: WindowZone[] = [
  { id: 'inbox', x: 0, y: 0, width: '30%', height: '100%' },
  { id: 'editor', x: '30%', y: 0, width: '70%', height: '65%' },
  { id: 'terminal', x: '30%', y: '65%', width: '70%', height: '35%' },
];

function Demo() {
  return (
    <Window.Group zones={zones} style={{ height: 480 }}>
      {zones.map(({ id, x, y, width, height }) => (
        <Box
          key={id}
          p="xs"
          style={{
            position: 'absolute',
            left: x,
            top: y,
            width,
            height,
            border: '1px dashed var(--mantine-color-default-border)',
          }}
        >
          <Text size="xs" c="dimmed">
            {id}
          </Text>
        </Box>
      ))}

      <Window
        id="zones-mail"
        title="Mail"
        opened
        defaultX={60}
        defaultY={60}
        defaultWidth={260}
        defaultHeight={180}
      >
        <Text size="sm">Drop me anywhere: I take the zone under the pointer.</Text>
      </Window>
      <Window
        id="zones-draft"
        title="Draft"
        opened
        defaultX={360}
        defaultY={200}
        defaultWidth={260}
        defaultHeight={180}
      >
        <Text size="sm">Hold Alt while you drop to stay where you are.</Text>
      </Window>
    </Window.Group>
  );
}

export const customZones: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  defaultExpanded: false,
};
