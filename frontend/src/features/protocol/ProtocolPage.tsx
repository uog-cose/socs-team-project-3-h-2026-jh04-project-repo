import { Divider, Stack, Title } from '@mantine/core'

import { SectionPlaceholder } from '../../components/SectionPlaceholder/SectionPlaceholder'
import { ProtocolCsv } from './ProtocolCsv'
import { ProtocolEditor } from './ProtocolEditor'
import { ProtocolPreview } from './ProtocolPreview'

export function ProtocolPage() {
  return (
    <Stack gap="lg">
      <ProtocolEditor />
      <Stack gap="sm">
        <Title order={4}>Or import from a file</Title>
        <ProtocolCsv />
      </Stack>
      <Divider />
      <ProtocolPreview />
      <SectionPlaceholder items={['Advanced solver options (#20)']} />
    </Stack>
  )
}
