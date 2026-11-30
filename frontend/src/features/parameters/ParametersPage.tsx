import { Stack, Text } from '@mantine/core'

import { ParameterCsv } from './ParameterCsv'
import { ParameterTable } from './ParameterTable'

export function ParametersPage() {
  return (
    <Stack gap="lg">
      <Text c="dimmed">
        Set the starting value and bounds for each parameter. Fixed parameters are not changed when
        fitting.
      </Text>
      <ParameterCsv />
      <ParameterTable />
    </Stack>
  )
}
