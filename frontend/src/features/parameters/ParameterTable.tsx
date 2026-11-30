import { Checkbox, NumberInput, Stack, Table, Text, Title } from '@mantine/core'

import { useCatalog } from '../../api/queries'
import type { ParameterRow } from '../../api/types'
import { useSessionStore } from '../../state/sessionStore'
import { parameterProblem } from './validation'

type Field = 'value' | 'lower' | 'upper'

function ParameterRows({ rows }: { rows: ParameterRow[] }) {
  const updateParameter = useSessionStore((state) => state.updateParameter)

  function handleNumber(key: string, field: Field, input: number | string) {
    // NumberInput passes a string while the box is empty or half-typed, e.g. "-"
    if (typeof input === 'number') updateParameter(key, { [field]: input })
  }

  return (
    <Table withTableBorder verticalSpacing="xs">
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Parameter</Table.Th>
          <Table.Th>Value</Table.Th>
          <Table.Th>Lower bound</Table.Th>
          <Table.Th>Upper bound</Table.Th>
          <Table.Th>Fixed</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {rows.map((row) => (
          <Table.Tr key={row.key}>
            <Table.Td>
              <Text size="sm">{row.label}</Text>
              <Text size="xs" c="dimmed" ff="monospace">
                {row.key}
              </Text>
            </Table.Td>
            {(['value', 'lower', 'upper'] as const).map((field) => (
              <Table.Td key={field}>
                <NumberInput
                  aria-label={`${row.label} ${field === 'value' ? 'value' : `${field} bound`}`}
                  value={row[field]}
                  onChange={(input) => handleNumber(row.key, field, input)}
                  error={field === 'value' ? parameterProblem(row) : undefined}
                  decimalScale={6}
                  hideControls
                />
              </Table.Td>
            ))}
            <Table.Td>
              <Checkbox
                aria-label={`${row.label} fixed`}
                checked={row.fixed}
                onChange={(event) =>
                  updateParameter(row.key, { fixed: event.currentTarget.checked })
                }
              />
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  )
}

/** Editable table of geometry and material parameters, grouped by material component. */
export function ParameterTable() {
  const { data: catalog } = useCatalog()
  const parameters = useSessionStore((state) => state.parameters)
  const components = useSessionStore((state) => state.material.components)

  const geometry = parameters.filter((row) => row.group === 'geometry')

  return (
    <Stack gap="lg">
      {geometry.length > 0 && (
        <Stack gap="xs">
          <Title order={3}>Geometry</Title>
          <ParameterRows rows={geometry} />
        </Stack>
      )}

      {components.length === 0 && (
        <Text c="dimmed">Add a material on the Material page to see its parameters.</Text>
      )}

      {components.map((component, index) => {
        const rows = parameters.filter((row) => row.componentId === component.id)
        const name = catalog?.materials.find((m) => m.type === component.type)?.name
        if (rows.length === 0) return null
        return (
          <Stack gap="xs" key={component.id}>
            <Title order={3}>
              Component {index + 1}: {name ?? component.type}
            </Title>
            <ParameterRows rows={rows} />
          </Stack>
        )
      })}
    </Stack>
  )
}
