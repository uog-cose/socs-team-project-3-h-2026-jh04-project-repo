import { Alert, ScrollArea, Stack, Table, Text, Title } from '@mantine/core'

import { useSessionStore } from '../../state/sessionStore'
import { axisProblem, generatePoints } from './generate'
import { useProtocolMeasures } from './useProtocolMeasures'

const AXIS_NAMES = ['x-axis', 'y-axis']

/** Up to 6 significant figures, without trailing zeros. */
const format = (n: number) => String(Number(n.toPrecision(6)))

export function ProtocolPreview() {
  const protocol = useSessionStore((state) => state.protocol)
  const { controlledLabel, axes } = useProtocolMeasures()

  const invalid = !protocol.values && protocol.axes.some((axis) => axisProblem(axis) !== null)
  const { rows, truncatedTo } = invalid ? { rows: [], truncatedTo: null } : generatePoints(protocol)
  const headers = axes === 2 ? AXIS_NAMES : [controlledLabel]

  return (
    <Stack gap="sm">
      <Title order={3}>Preview</Title>

      {invalid ? (
        <Text size="sm" c="dimmed">
          Fix the range above to see the input values.
        </Text>
      ) : (
        <>
          <Text size="sm" c="dimmed">
            {rows.length} points{axes === 2 ? `, ${controlledLabel} on each axis` : ''}
            {protocol.values ? ', from the imported file' : ''}.
          </Text>

          {truncatedTo !== null && (
            <Alert color="yellow">
              The axes have different numbers of points, so only the first {truncatedTo} of each
              will be used.
            </Alert>
          )}

          <ScrollArea.Autosize mah={280} type="auto">
            <Table striped withTableBorder stickyHeader aria-label="Generated input values">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>#</Table.Th>
                  {headers.map((header) => (
                    <Table.Th key={header}>{header}</Table.Th>
                  ))}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {rows.map((row, i) => (
                  <Table.Tr key={i}>
                    <Table.Td>{i + 1}</Table.Td>
                    {row.map((value, axis) => (
                      <Table.Td key={axis} ff="monospace">
                        {format(value)}
                      </Table.Td>
                    ))}
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </ScrollArea.Autosize>
        </>
      )}
    </Stack>
  )
}
