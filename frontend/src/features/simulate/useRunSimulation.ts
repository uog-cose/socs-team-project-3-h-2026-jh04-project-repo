import { useCallback } from 'react'

import { useSimulate } from '../../api/queries'
import { selectSessionConfig, useSessionStore } from '../../state/sessionStore'
import { useSimulationStore } from '../../state/simulationStore'

/**
 * Returns a function that sends the current session config to POST /simulate and keeps the
 * result in the simulation store.
 *
 * mutateAsync is awaited rather than given callbacks, so the result is still saved if the user
 * switches section (and this page unmounts) while the run is going.
 */
export function useRunSimulation() {
  const { mutateAsync } = useSimulate()

  return useCallback(async () => {
    const { running, start, succeed, fail } = useSimulationStore.getState()
    if (running) return

    const config = selectSessionConfig(useSessionStore.getState())
    start()
    try {
      const response = await mutateAsync({ config })
      succeed({ config, response })
    } catch (error) {
      fail(error instanceof Error ? error.message : 'The simulation failed.')
    }
  }, [mutateAsync])
}
