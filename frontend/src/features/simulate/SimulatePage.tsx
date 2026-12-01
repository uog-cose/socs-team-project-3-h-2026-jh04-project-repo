import { Alert, Button, Group, Stack, Text } from '@mantine/core'
import { IconDownload, IconPlayerPlay } from '@tabler/icons-react'
import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'

import { useCatalog } from '../../api/queries'
import { Plot } from '../../components/Plot/Plot'
import { axisLabel } from '../../components/Plot/axisLabel'
import { SectionPlaceholder } from '../../components/SectionPlaceholder/SectionPlaceholder'
import { selectSessionConfig, useSessionStore } from '../../state/sessionStore'
import { type SimulationRun, useSimulationStore } from '../../state/simulationStore'
import { isStale, resultSeries, resultsToCsv, runMeasures, runProblem } from './results'
import { useRunSimulation } from './useRunSimulation'

function download(text: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

function Results({ run }: { run: SimulationRun }) {
  const { data: catalog } = useCatalog()
  const current = useSessionStore(useShallow(selectSessionConfig))
  const series = useMemo(() => resultSeries(run), [run])

  // Label with the run's own experiment and units, not the current ones, which may have changed.
  const { experiment, protocol, units } = run.config
  const measures = runMeasures(run, catalog)
  const experimentName =
    catalog?.experiments.find((e) => e.type === experiment.type)?.name ?? experiment.type

  return (
    <Stack gap="sm">
      {isStale(run, current) && (
        <Alert color="yellow">
          The settings have changed since this run. Run the simulation again to update the results.
        </Alert>
      )}
      <Plot
        series={series}
        xLabel={axisLabel(measures.input, units)}
        yLabel={axisLabel(measures.output, units)}
        filename="pymecht-simulation"
      />
      <Text size="xs" c="dimmed">
        {experimentName}, {protocol.control}-controlled, {run.response.input.length} points.
      </Text>
    </Stack>
  )
}

export function SimulatePage() {
  const config = useSessionStore(useShallow(selectSessionConfig))
  const { running, error, result, dismissError } = useSimulationStore(
    useShallow(({ running, error, result, dismissError }) => ({
      running,
      error,
      result,
      dismissError,
    })),
  )
  const { data: catalog } = useCatalog()
  const run = useRunSimulation()
  const problem = runProblem(config)

  function handleDownload() {
    if (!result) return
    download(resultsToCsv(result, runMeasures(result, catalog)), 'simulation-results.csv')
  }

  return (
    <Stack gap="lg">
      <Text c="dimmed">
        Run pyMechT with the material, experiment, parameters and protocol from the other sections.
      </Text>

      <Stack gap="xs">
        <Group gap="sm">
          <Button
            leftSection={<IconPlayerPlay size={16} />}
            onClick={() => void run()}
            loading={running}
            disabled={problem !== null}
          >
            Run simulation
          </Button>
          <Button
            variant="default"
            leftSection={<IconDownload size={16} />}
            onClick={handleDownload}
            disabled={!result}
          >
            Download CSV
          </Button>
          {running && (
            <Text size="sm" c="dimmed" role="status">
              Running pyMechT…
            </Text>
          )}
        </Group>
        {problem && (
          <Text size="sm" c="dimmed">
            {problem}
          </Text>
        )}
      </Stack>

      {error && (
        <Alert color="red" title="Simulation failed" withCloseButton onClose={dismissError}>
          {error}
        </Alert>
      )}

      {result ? (
        <Results run={result} />
      ) : (
        !running && <Text c="dimmed">Run a simulation to see the results here.</Text>
      )}

      <SectionPlaceholder items={['Readable errors in the log panel (#25)']} />
    </Stack>
  )
}
