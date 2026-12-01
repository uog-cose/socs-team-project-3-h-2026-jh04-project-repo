import {
  Alert,
  Button,
  FileButton,
  Group,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
} from '@mantine/core'
import { IconUpload } from '@tabler/icons-react'
import { useState } from 'react'

import { useCatalog } from '../../api/queries'
import { useLogStore } from '../../state/logStore'
import { useSessionStore } from '../../state/sessionStore'
import {
  checkColumnCount,
  dataColumns,
  parseCsvTable,
  ProtocolCsvError,
  selectProtocolColumns,
  type CsvTable,
} from './csv'

interface Pending {
  fileName: string
  table: CsvTable
  /** The chosen column index for each axis, as a string for Select, or null if not chosen. */
  chosen: (string | null)[]
}

const AXIS_NAMES = ['x-axis', 'y-axis']

export function ProtocolCsv() {
  const experiment = useSessionStore((state) => state.experiment)
  const values = useSessionStore((state) => state.protocol.values)
  const source = useSessionStore((state) => state.protocolSource)
  const importProtocol = useSessionStore((state) => state.importProtocol)
  const clearImportedProtocol = useSessionStore((state) => state.clearImportedProtocol)
  const log = useLogStore((state) => state.append)
  const { data: catalog } = useCatalog()

  const [pending, setPending] = useState<Pending | null>(null)
  const [error, setError] = useState<string | null>(null)

  const axes = experiment.type === 'biaxial' ? 2 : 1
  const catalogExperiment = catalog?.experiments.find((e) => e.type === experiment.type)
  const measure =
    catalogExperiment?.inputMeasures.find((m) => m.id === experiment.inputMeasure)?.label ??
    experiment.inputMeasure

  function fail(fileName: string, message: string) {
    setPending(null)
    setError(message)
    log('error', `Could not import ${fileName}: ${message}`)
  }

  async function handleFile(file: File | null) {
    if (!file) return
    setError(null)
    try {
      const table = parseCsvTable(await file.text())
      const problem = checkColumnCount(table, axes)
      if (problem) return fail(file.name, problem)
      // Start with the last usable columns, as files often begin with a time or index column.
      const usable = dataColumns(table)
      setPending({ fileName: file.name, table, chosen: usable.slice(-axes).map(String) })
    } catch (err) {
      if (!(err instanceof ProtocolCsvError)) throw err
      fail(file.name, err.message)
    }
  }

  function handleApply() {
    if (!pending) return
    const indexes = pending.chosen.filter((c) => c !== null).map(Number)
    try {
      const points = selectProtocolColumns(pending.table, indexes, axes)
      const columns = indexes.map((i) => pending.table.columns[i])
      importProtocol(points, { fileName: pending.fileName, columns })
      log('info', `Imported ${points.length} protocol points from ${pending.fileName}.`)
      setPending(null)
      setError(null)
    } catch (err) {
      if (!(err instanceof ProtocolCsvError)) throw err
      setError(err.message)
    }
  }

  function handleClear() {
    clearImportedProtocol()
    log('info', 'Removed the imported protocol; using the axis ranges again.')
  }

  const usable = pending ? dataColumns(pending.table) : []
  const options = usable.map((i) => ({ value: String(i), label: pending!.table.columns[i] }))

  return (
    <Stack gap="sm">
      <Text size="sm" c="dimmed">
        Load the {measure.toLowerCase()} for each point from a CSV file.{' '}
        {axes === 2 ? 'Biaxial experiments need two columns, one per axis.' : 'Choose one column.'}
      </Text>

      <Group gap="sm">
        <FileButton onChange={handleFile} accept=".csv,.txt,text/csv">
          {(props) => (
            <Button {...props} variant="default" leftSection={<IconUpload size={16} />}>
              Import CSV
            </Button>
          )}
        </FileButton>
      </Group>

      {error && (
        <Alert color="red" title="Import failed" onClose={() => setError(null)} withCloseButton>
          {error}
        </Alert>
      )}

      {pending && (
        <Paper withBorder p="md">
          <Stack gap="sm">
            <Text size="sm">
              {pending.fileName}: {pending.table.rows.length} rows. Choose which column to use
              {axes === 2 ? ' for each axis' : ''}.
            </Text>
            <SimpleGrid cols={{ base: 1, sm: axes }}>
              {pending.chosen.map((value, axis) => (
                <Select
                  key={axis}
                  label={axes === 2 ? `${measure} (${AXIS_NAMES[axis]})` : measure}
                  data={options}
                  value={value}
                  onChange={(next) =>
                    setPending({
                      ...pending,
                      chosen: pending.chosen.map((c, i) => (i === axis ? next : c)),
                    })
                  }
                  allowDeselect={false}
                />
              ))}
            </SimpleGrid>
            <Group gap="sm">
              <Button onClick={handleApply}>Use these columns</Button>
              <Button variant="default" onClick={() => setPending(null)}>
                Cancel
              </Button>
            </Group>
          </Stack>
        </Paper>
      )}

      {values && source && !pending && (
        <Alert color="blue" title="Using an imported protocol">
          <Stack gap="xs">
            <Text size="sm">
              {values.length} points from {source.fileName} ({source.columns.join(', ')}). These are
              used instead of the axis ranges.
            </Text>
            <Group>
              <Button size="xs" variant="default" onClick={handleClear}>
                Remove imported protocol
              </Button>
            </Group>
          </Stack>
        </Alert>
      )}
    </Stack>
  )
}
