import { Alert, Button, Group, Stack, Text } from '@mantine/core'
import { IconPlayerPlay } from '@tabler/icons-react'
import { useShallow } from 'zustand/react/shallow'

import { useCatalog } from '../../api/queries'
import { SectionPlaceholder } from '../../components/SectionPlaceholder/SectionPlaceholder'
import { selectSessionConfig, useSessionStore } from '../../state/sessionStore'
import { type SimulationRun, useSimulationStore } from '../../state/simulationStore'
import { runProblem } from './results'
import { useRunSimulation } from './useRunSimulation'

function Results({ run }: { run: SimulationRun }) {
  const { data: catalog } = useCatalog()
  const { experiment, protocol } = run.config
  const experimentName =
    catalog?.experiments.find((e) => e.type === experiment.type)?.name ?? experiment.type

  return (
    <Text size="xs" c="dimmed">
      {experimentName}, {protocol.control}-controlled, {run.response.input.length} points.
    </Text>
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
  const run = useRunSimulation()
  const problem = runProblem(config)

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
