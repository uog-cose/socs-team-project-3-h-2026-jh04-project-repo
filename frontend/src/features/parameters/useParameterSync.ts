import { useEffect } from 'react'

import { useBuildParameters } from '../../api/queries'
import { useLogStore } from '../../state/logStore'
import { useSessionStore } from '../../state/sessionStore'

/**
 * Rebuilds the parameter table whenever the material or experiment type changes.
 *
 * The current rows are sent as `previous`, so the backend keeps any values the user has
 * already edited, even when components are reordered.
 */
export function useParameterSync() {
  const components = useSessionStore((state) => state.material.components)
  const experimentType = useSessionStore((state) => state.experiment.type)
  const setParameters = useSessionStore((state) => state.setParameters)
  const log = useLogStore((state) => state.append)
  const { mutate } = useBuildParameters()

  useEffect(() => {
    const { material, experiment, parameters: previous } = useSessionStore.getState()
    // TanStack Query only runs these callbacks for the latest call, so a slow, older response
    // can't overwrite a newer table.
    mutate(
      { material, experiment, previous },
      {
        onSuccess: ({ parameters }) => setParameters(parameters),
        onError: (error) => log('error', `Could not update the parameter table: ${error.message}`),
      },
    )
  }, [components, experimentType, mutate, setParameters, log])
}
