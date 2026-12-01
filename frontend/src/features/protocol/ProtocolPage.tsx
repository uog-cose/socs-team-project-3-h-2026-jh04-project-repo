import { Stack } from '@mantine/core'

import { SectionPlaceholder } from '../../components/SectionPlaceholder/SectionPlaceholder'
import { ProtocolCsv } from './ProtocolCsv'

export function ProtocolPage() {
  return (
    <Stack gap="lg">
      <ProtocolCsv />
      <SectionPlaceholder
        items={['Displacement- or force-controlled loading (#18)', 'Advanced solver options (#20)']}
      />
    </Stack>
  )
}
